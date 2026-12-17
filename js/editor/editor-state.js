// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Editing state of the web editor: the layout being edited, the selection,
// undo / redo, the grid and the zoom. No DOM here (tested with node --test).
//
// Rules (requirements chapter 4 and 5):
//  - The layout always stays valid for format version 1 (every element inside
//    the canvas, unique IDs, at most 256 elements, ...). An edit that would
//    break a rule is refused with an error (the same codes as the file
//    reader, see js/i18n.js) and nothing changes.
//  - One user operation = one undo step. Redo restores the same IDs, order
//    and coordinates (the stored snapshot itself).
//  - Zoom and the grid never change the layout.
//  - Shrinking the canvas so that an element would stick out is refused.

import inputsData from '../data/inputs.js';
import { FORMAT_VERSION, INPUT_DEVICES, INPUT_TYPES, LIMITS, codePointLength } from '../format/layout-format.js';

export const GRID_SIZES = Object.freeze([1, 4, 8, 16]);
export const DEFAULT_GRID_SIZE = 8;
/** Recommended minimum element size when creating / resizing (requirements 5.1). */
export const RECOMMENDED_MIN_SIZE = 16;
export const ZOOM_LEVELS = Object.freeze([0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]);
export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 4;
export const HISTORY_LIMIT = 200;
export const DEFAULT_ELEMENT_SIZE = 54; // one key of the free skins
export const DEFAULT_NAME = 'My Layout';
export const DEFAULT_CANVAS = Object.freeze({ keyboardMouse: [320, 160], gamepad: [480, 240] });

const ID_CHARS = /^[A-Za-z0-9_-]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const INPUTS = new Map(inputsData.inputs.map((i) => [i.id, i]));

// ---------------------------------------------------------------------------
// Plain helpers
// ---------------------------------------------------------------------------

function cloneElement(e) {
  const out = { id: e.id, type: e.type };
  if (e.shape !== undefined) out.shape = e.shape;
  out.input = e.input;
  out.label = e.label;
  if (e.labelSize !== undefined) out.labelSize = e.labelSize;
  out.x = e.x;
  out.y = e.y;
  out.width = e.width;
  out.height = e.height;
  return out;
}

/** Copy with only the members of format version 1 (labelSize kept only when set). */
export function cloneLayout(layout) {
  return {
    formatVersion: FORMAT_VERSION,
    name: layout.name,
    device: layout.device,
    width: layout.width,
    height: layout.height,
    elements: layout.elements.map(cloneElement),
  };
}

export function newLayout(device = 'keyboardMouse', options = {}) {
  const [w, h] = DEFAULT_CANVAS[device] ?? DEFAULT_CANVAS.keyboardMouse;
  return {
    formatVersion: FORMAT_VERSION,
    name: options.name ?? DEFAULT_NAME,
    device,
    width: options.width ?? w,
    height: options.height ?? h,
    elements: [],
  };
}

export function snap(value, grid) {
  if (!grid || grid <= 1) return Math.round(value);
  return Math.round(value / grid) * grid;
}

function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

function err(code, extra = {}) {
  return { ok: false, error: { code, ...extra } };
}

const OK = Object.freeze({ ok: true });

/** Element ID from an input ID: key.W -> "w", mouse.left -> "mouse-left", pad.dpad_up -> "dpad_up". */
export function baseIdForInput(input) {
  const dot = input.indexOf('.');
  let rest = (dot >= 0 ? input.slice(dot + 1) : input).toLowerCase();
  if (input.startsWith('mouse.')) rest = `mouse-${rest}`;
  rest = rest.replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return (rest || 'button').slice(0, 56);
}

/** A free ID: base, base-2, base-3, ... (always 1..64 allowed characters). */
export function uniqueId(base, used) {
  let clean = String(base).replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 56);
  if (clean === '') clean = 'button';
  if (!used.has(clean)) return clean;
  const stem = clean.replace(/-\d+$/, '') || clean;
  for (let n = 2; ; n += 1) {
    const id = `${stem}-${n}`;
    if (!used.has(id)) return id;
  }
}

/** Label a new element gets for this input (JIS legend when the user chose JIS). */
export function defaultLabelFor(input, keyboardLayout = 'us') {
  const info = INPUTS.get(input);
  if (!info) return '';
  if (keyboardLayout === 'jis' && typeof info.defaultLabelJis === 'string') return info.defaultLabelJis;
  return info.defaultLabel ?? '';
}

function defaultSizeFor(input, label) {
  if (INPUT_TYPES.get(input) === 'stick') return [152, 152];
  if (input === 'key.Space') return [182, DEFAULT_ELEMENT_SIZE];
  return [codePointLength(label) > 1 ? 80 : DEFAULT_ELEMENT_SIZE, DEFAULT_ELEMENT_SIZE];
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** First grid position where a w x h element overlaps nothing (row by row), or null. */
export function findFreeSpot(layout, w, h, step = DEFAULT_GRID_SIZE) {
  const s = Math.max(step, 4);
  const start = Math.min(8, layout.width - w, layout.height - h);
  let checks = 0;
  for (let y = Math.max(0, start); y + h <= layout.height; y += s) {
    for (let x = Math.max(0, start); x + w <= layout.width; x += s) {
      checks += 1;
      if (checks > 20000) return null;
      const box = { x, y, width: w, height: h };
      if (!layout.elements.some((e) => overlaps(box, e))) return { x, y };
    }
  }
  return null;
}

/** Bounding box of elements. */
function bounds(elements) {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const e of elements) {
    left = Math.min(left, e.x);
    top = Math.min(top, e.y);
    right = Math.max(right, e.x + e.width);
    bottom = Math.max(bottom, e.y + e.height);
  }
  return { left, top, right, bottom };
}

/** Limit a move (dx, dy) of these elements so that all stay inside the canvas. */
export function clampGroupDelta(layout, elements, dx, dy) {
  if (elements.length === 0) return { dx: 0, dy: 0 };
  const b = bounds(elements);
  return {
    dx: clamp(dx, -b.left, layout.width - b.right),
    dy: clamp(dy, -b.top, layout.height - b.bottom),
  };
}

/** First element that does not fit in a w x h canvas: { index, id, edge } or null. */
export function firstOutside(layout, width, height) {
  for (let i = 0; i < layout.elements.length; i += 1) {
    const e = layout.elements[i];
    if (e.x + e.width > width) return { index: i, id: e.id, edge: 'right' };
    if (e.y + e.height > height) return { index: i, id: e.id, edge: 'bottom' };
  }
  return null;
}

const INTEGER_TEXT = /^(0|[1-9][0-9]*)$/;

/**
 * Integer from a number field (text as typed). Same rule as the file:
 * plain digits only. Returns { ok, value } or { ok: false, code }.
 */
export function parseIntegerText(text, min, max) {
  const t = String(text).trim();
  if (t === '') return { ok: false, code: 'MISSING_FIELD' };
  if (!INTEGER_TEXT.test(t)) return { ok: false, code: 'NUMBER_FORMAT' };
  if (t.length > 9) return { ok: false, code: 'OUT_OF_RANGE', min, max };
  const value = Number(t);
  if (value < min || value > max) return { ok: false, code: 'OUT_OF_RANGE', min, max };
  return { ok: true, value };
}

function checkText(text, min, max) {
  if (typeof text !== 'string') return 'TYPE_MISMATCH';
  if (LONE_SURROGATE.test(text)) return 'UTF8_INVALID';
  const len = codePointLength(text);
  if (len < min || len > max) return 'STRING_LENGTH';
  if (CONTROL.test(text)) return 'CONTROL_CHAR';
  return null;
}

// ---------------------------------------------------------------------------
// Editor state
// ---------------------------------------------------------------------------

export class EditorState {
  constructor(layout = newLayout()) {
    this.listeners = new Set();
    this.grid = { enabled: true, size: DEFAULT_GRID_SIZE };
    this.zoom = 1;
    this.keyboardLayout = 'us';
    this.nextSerial = 1;
    this.gesture = null;
    this.reset(layout);
  }

  // -- notifications -------------------------------------------------------

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(kind) {
    for (const fn of this.listeners) fn(kind);
  }

  // -- document / history --------------------------------------------------

  /**
   * Replace the whole layout (new, template, open, draft). Clears history.
   * @param {object} layout a valid layout (from parseLayout or newLayout)
   * @param {{dirty?: boolean}} [options] dirty: the result is not saved to a file yet
   */
  reset(layout, options = {}) {
    this.doc = cloneLayout(layout);
    this.selection = [];
    this.undoStack = [];
    this.redoStack = [];
    this.gesture = null;
    this.serial = this.nextSerial;
    this.nextSerial += 1;
    this.savedSerial = options.dirty ? -1 : this.serial;
    this.emit('reset');
  }

  get dirty() {
    return this.serial !== this.savedSerial;
  }

  /** The layout was written to a file. */
  markSaved() {
    this.savedSerial = this.serial;
    this.emit('saved');
  }

  canUndo() {
    return this.undoStack.length > 0 && !this.gesture;
  }

  canRedo() {
    return this.redoStack.length > 0 && !this.gesture;
  }

  snapshot() {
    return { doc: this.doc, selection: [...this.selection], serial: this.serial };
  }

  restore(snap) {
    this.doc = snap.doc;
    this.selection = snap.selection.filter((id) => this.doc.elements.some((e) => e.id === id));
    this.serial = snap.serial;
  }

  /** Store a new layout as one undo step. The old layout object is kept as is (never mutated). */
  commit(doc, selection = this.selection) {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    this.redoStack = [];
    this.doc = doc;
    this.selection = [...selection];
    this.serial = this.nextSerial;
    this.nextSerial += 1;
    this.emit('change');
    return OK;
  }

  undo() {
    if (!this.canUndo()) return false;
    this.redoStack.push(this.snapshot());
    this.restore(this.undoStack.pop());
    this.emit('change');
    return true;
  }

  redo() {
    if (!this.canRedo()) return false;
    this.undoStack.push(this.snapshot());
    this.restore(this.redoStack.pop());
    this.emit('change');
    return true;
  }

  // -- selection (not part of the history steps) ----------------------------

  indexOf(id) {
    return this.doc.elements.findIndex((e) => e.id === id);
  }

  element(id) {
    return this.doc.elements.find((e) => e.id === id) ?? null;
  }

  selectedElements() {
    const set = new Set(this.selection);
    return this.doc.elements.filter((e) => set.has(e.id));
  }

  setSelection(ids) {
    const valid = new Set(this.doc.elements.map((e) => e.id));
    const next = [...new Set(ids)].filter((id) => valid.has(id));
    if (next.length === this.selection.length && next.every((id, i) => id === this.selection[i])) return;
    this.selection = next;
    this.emit('selection');
  }

  toggleSelection(id) {
    if (this.selection.includes(id)) this.setSelection(this.selection.filter((s) => s !== id));
    else this.setSelection([...this.selection, id]);
  }

  selectAll() {
    this.setSelection(this.doc.elements.map((e) => e.id));
  }

  clearSelection() {
    this.setSelection([]);
  }

  // -- view (never changes the layout) --------------------------------------

  setZoom(zoom) {
    const z = clamp(Number(zoom) || 1, ZOOM_MIN, ZOOM_MAX);
    if (z === this.zoom) return;
    this.zoom = z;
    this.emit('view');
  }

  zoomIn() {
    const next = ZOOM_LEVELS.find((z) => z > this.zoom + 1e-9);
    if (next) this.setZoom(next);
  }

  zoomOut() {
    const prev = [...ZOOM_LEVELS].reverse().find((z) => z < this.zoom - 1e-9);
    if (prev) this.setZoom(prev);
  }

  setGrid({ enabled = this.grid.enabled, size = this.grid.size } = {}) {
    const s = GRID_SIZES.includes(Number(size)) ? Number(size) : DEFAULT_GRID_SIZE;
    this.grid = { enabled: Boolean(enabled), size: s };
    this.emit('view');
  }

  gridStep() {
    return this.grid.enabled ? this.grid.size : 1;
  }

  setKeyboardLayout(layout) {
    this.keyboardLayout = layout;
    this.emit('view');
  }

  // -- layout properties ----------------------------------------------------

  setName(name) {
    const code = checkText(name, 1, LIMITS.nameMax);
    if (code) return err(code, { path: '/name', min: 1, max: LIMITS.nameMax });
    if (name === this.doc.name) return OK;
    return this.commit({ ...cloneLayout(this.doc), name });
  }

  /** Canvas size. Refused (with the first element that would stick out) when shrinking cuts an element. */
  setCanvasSize(width, height) {
    for (const [v, path] of [
      [width, '/width'],
      [height, '/height'],
    ]) {
      if (!Number.isInteger(v)) return err('NUMBER_FORMAT', { path });
      if (v < 1 || v > LIMITS.canvasMax) return err('OUT_OF_RANGE', { path, min: 1, max: LIMITS.canvasMax });
    }
    const outside = firstOutside(this.doc, width, height);
    if (outside) {
      return err('CANVAS_SHRINK_BLOCKED', {
        path: `/elements/${outside.index}`,
        edge: outside.edge,
        width,
        height,
      });
    }
    if (width === this.doc.width && height === this.doc.height) return OK;
    return this.commit({ ...cloneLayout(this.doc), width, height });
  }

  // -- elements -------------------------------------------------------------

  /**
   * Add a button for this input. Place: options.x/y, else the first free
   * grid spot, else the top left corner.
   */
  addElement(input, options = {}) {
    if (!INPUT_DEVICES.has(input)) return err('UNKNOWN_INPUT', { value: input });
    if (INPUT_DEVICES.get(input) !== this.doc.device) return err('INPUT_DEVICE_MISMATCH', { value: input });
    if (this.doc.elements.length >= LIMITS.elementsMax) return err('TOO_MANY_ELEMENTS');
    const type = INPUT_TYPES.get(input) ?? 'button';
    const label = options.label ?? defaultLabelFor(input, this.keyboardLayout);
    let [w, h] = defaultSizeFor(input, label);
    w = Math.min(options.width ?? w, this.doc.width);
    h = Math.min(options.height ?? h, this.doc.height);
    let spot = options.x !== undefined && options.y !== undefined ? { x: options.x, y: options.y } : null;
    if (!spot) spot = findFreeSpot(this.doc, w, h, this.gridStep() > 1 ? this.gridStep() : DEFAULT_GRID_SIZE) ?? { x: 0, y: 0 };
    const x = clamp(spot.x, 0, this.doc.width - w);
    const y = clamp(spot.y, 0, this.doc.height - h);
    const used = new Set(this.doc.elements.map((e) => e.id));
    const id = uniqueId(options.id ?? baseIdForInput(input), used);
    const element = { id, type };
    if (type === 'button') {
      const buttons = this.doc.elements.filter((e) => e.type === 'button');
      const preferCircle = options.shape === 'circle' || (options.shape === undefined && buttons.length > 0 && buttons.every((e) => e.shape === 'circle'));
      if (preferCircle) element.shape = 'circle';
    }
    Object.assign(element, { input, label, x, y, width: w, height: h });
    const doc = cloneLayout(this.doc);
    doc.elements.push(element);
    this.commit(doc, [id]);
    return { ok: true, id };
  }

  deleteSelected() {
    if (this.selection.length === 0) return err('NOTHING_SELECTED');
    const set = new Set(this.selection);
    const doc = cloneLayout(this.doc);
    doc.elements = doc.elements.filter((e) => !set.has(e.id));
    return this.commit(doc, []);
  }

  /**
   * Copy the selected elements with new unique IDs. The copies go to the
   * front (end of the list) in the original order, moved by one grid step
   * when there is room. One undo step.
   */
  duplicateSelected() {
    const originals = this.selectedElements();
    if (originals.length === 0) return err('NOTHING_SELECTED');
    if (this.doc.elements.length + originals.length > LIMITS.elementsMax) return err('TOO_MANY_ELEMENTS');
    const step = Math.max(this.gridStep(), DEFAULT_GRID_SIZE);
    const { dx, dy } = clampGroupDelta(this.doc, originals, step, step);
    const used = new Set(this.doc.elements.map((e) => e.id));
    const doc = cloneLayout(this.doc);
    const ids = [];
    for (const e of originals) {
      const id = uniqueId(e.id, used);
      used.add(id);
      ids.push(id);
      doc.elements.push({ ...cloneElement(e), id, x: e.x + dx, y: e.y + dy });
    }
    this.commit(doc, ids);
    return { ok: true, ids };
  }

  /** Move the selected elements (kept inside the canvas as a group). */
  moveSelectedBy(dx, dy) {
    const sel = this.selectedElements();
    if (sel.length === 0) return err('NOTHING_SELECTED');
    const d = clampGroupDelta(this.doc, sel, dx, dy);
    if (d.dx === 0 && d.dy === 0) return OK;
    return this.commit(movedLayout(this.doc, this.selection, d.dx, d.dy));
  }

  /**
   * Change members of one element (values already converted). Checked with
   * the file rules; an invalid value changes nothing.
   * @param {string} id
   * @param {{id?, input?, label?, labelSize?: number|null, x?, y?, width?, height?}} props
   *   labelSize: null removes it (automatic size)
   */
  updateElement(id, props) {
    const index = this.indexOf(id);
    if (index < 0) return err('NOTHING_SELECTED');
    const base = `/elements/${index}`;
    const before = this.doc.elements[index];
    const next = cloneElement(before);

    if (props.id !== undefined && props.id !== before.id) {
      const len = codePointLength(String(props.id));
      if (typeof props.id !== 'string' || len < 1 || len > LIMITS.idMax) {
        return err('STRING_LENGTH', { path: `${base}/id`, min: 1, max: LIMITS.idMax });
      }
      if (!ID_CHARS.test(props.id)) return err('INVALID_ID', { path: `${base}/id` });
      if (this.doc.elements.some((e) => e.id === props.id)) return err('DUPLICATE_ID', { path: `${base}/id`, value: props.id });
      next.id = props.id;
    }
    if (props.input !== undefined && props.input !== before.input) {
      if (!INPUT_DEVICES.has(props.input)) return err('UNKNOWN_INPUT', { path: `${base}/input`, value: props.input });
      if (INPUT_DEVICES.get(props.input) !== this.doc.device) {
        return err('INPUT_DEVICE_MISMATCH', { path: `${base}/input`, value: props.input });
      }
      const nextType = INPUT_TYPES.get(props.input) ?? 'button';
      next.type = nextType;
      if (nextType === 'stick') delete next.shape;
      next.input = props.input;
      // A label that is still the default of the old input follows the new input.
      if (props.label === undefined) {
        const oldDefaults = [defaultLabelFor(before.input, 'us'), defaultLabelFor(before.input, 'jis')];
        if (oldDefaults.includes(before.label)) next.label = defaultLabelFor(props.input, this.keyboardLayout);
      }
    }
    if (props.shape !== undefined) {
      if (props.shape === null || props.shape === 'rect') {
        delete next.shape;
      } else if (props.shape === 'circle') {
        const rest = {
          input: next.input,
          label: next.label,
          ...(next.labelSize !== undefined ? { labelSize: next.labelSize } : {}),
          x: next.x,
          y: next.y,
          width: next.width,
          height: next.height,
        };
        for (const k of ['shape', 'input', 'label', 'labelSize', 'x', 'y', 'width', 'height']) delete next[k];
        next.shape = 'circle';
        Object.assign(next, rest);
      } else {
        return err('UNKNOWN_SHAPE', { path: `${base}/shape`, value: props.shape });
      }
    }
    if (props.label !== undefined) {
      const code = checkText(props.label, 0, LIMITS.labelMax);
      if (code) return err(code, { path: `${base}/label`, min: 0, max: LIMITS.labelMax });
      next.label = props.label;
    }
    if (props.labelSize !== undefined) {
      if (props.labelSize === null) {
        delete next.labelSize;
      } else {
        if (!Number.isInteger(props.labelSize)) return err('NUMBER_FORMAT', { path: `${base}/labelSize` });
        if (props.labelSize < LIMITS.labelSizeMin || props.labelSize > LIMITS.labelSizeMax) {
          return err('OUT_OF_RANGE', { path: `${base}/labelSize`, min: LIMITS.labelSizeMin, max: LIMITS.labelSizeMax });
        }
        // Keep the member order of the file: labelSize sits between label and x.
        const { x, y, width, height } = next;
        delete next.x;
        delete next.y;
        delete next.width;
        delete next.height;
        next.labelSize = props.labelSize;
        Object.assign(next, { x, y, width, height });
      }
    }
    for (const [key, min, max] of [
      ['x', 0, LIMITS.coordinateMax],
      ['y', 0, LIMITS.coordinateMax],
      ['width', 1, LIMITS.elementSizeMax],
      ['height', 1, LIMITS.elementSizeMax],
    ]) {
      if (props[key] === undefined) continue;
      const v = props[key];
      if (!Number.isInteger(v)) return err('NUMBER_FORMAT', { path: `${base}/${key}` });
      if (v < min || v > max) return err('OUT_OF_RANGE', { path: `${base}/${key}`, min, max });
      next[key] = v;
    }
    if (next.x + next.width > this.doc.width) return err('OUT_OF_CANVAS', { path: base, edge: 'right', elementId: next.id });
    if (next.y + next.height > this.doc.height) return err('OUT_OF_CANVAS', { path: base, edge: 'bottom', elementId: next.id });

    const same = JSON.stringify(next) === JSON.stringify(before);
    if (same) return OK;
    const doc = cloneLayout(this.doc);
    doc.elements[index] = next;
    const selection = this.selection.map((s) => (s === before.id ? next.id : s));
    this.commit(doc, selection);
    const small = next.width < RECOMMENDED_MIN_SIZE || next.height < RECOMMENDED_MIN_SIZE;
    return { ok: true, id: next.id, belowRecommended: small };
  }

  /** Change the drawing order of the selected elements. where: front | back | forward | backward. */
  reorderSelected(where) {
    const set = new Set(this.selection);
    if (set.size === 0) return err('NOTHING_SELECTED');
    const list = cloneLayout(this.doc).elements;
    let out;
    if (where === 'front') {
      out = [...list.filter((e) => !set.has(e.id)), ...list.filter((e) => set.has(e.id))];
    } else if (where === 'back') {
      out = [...list.filter((e) => set.has(e.id)), ...list.filter((e) => !set.has(e.id))];
    } else if (where === 'forward') {
      out = [...list];
      for (let i = out.length - 2; i >= 0; i -= 1) {
        if (set.has(out[i].id) && !set.has(out[i + 1].id)) [out[i], out[i + 1]] = [out[i + 1], out[i]];
      }
    } else if (where === 'backward') {
      out = [...list];
      for (let i = 1; i < out.length; i += 1) {
        if (set.has(out[i].id) && !set.has(out[i - 1].id)) [out[i], out[i - 1]] = [out[i - 1], out[i]];
      }
    } else {
      throw new Error(`unknown order ${where}`);
    }
    if (out.every((e, i) => e.id === this.doc.elements[i].id)) return OK;
    const doc = cloneLayout(this.doc);
    doc.elements = out;
    return this.commit(doc);
  }

  /**
   * Align the selected elements (2 or more).
   * mode: left | hcenter | right | top | vcenter | bottom
   */
  alignSelected(mode) {
    const sel = this.selectedElements();
    if (sel.length < 2) return err('NEED_TWO');
    const b = bounds(sel);
    const set = new Set(this.selection);
    const doc = cloneLayout(this.doc);
    for (const e of doc.elements) {
      if (!set.has(e.id)) continue;
      if (mode === 'left') e.x = b.left;
      else if (mode === 'right') e.x = b.right - e.width;
      else if (mode === 'hcenter') e.x = Math.round((b.left + b.right - e.width) / 2);
      else if (mode === 'top') e.y = b.top;
      else if (mode === 'bottom') e.y = b.bottom - e.height;
      else if (mode === 'vcenter') e.y = Math.round((b.top + b.bottom - e.height) / 2);
      else throw new Error(`unknown alignment ${mode}`);
      e.x = clamp(e.x, 0, doc.width - e.width);
      e.y = clamp(e.y, 0, doc.height - e.height);
    }
    if (JSON.stringify(doc.elements) === JSON.stringify(this.doc.elements)) return OK;
    return this.commit(doc);
  }

  /**
   * Same gaps between the selected elements (3 or more), from the first to
   * the last in that direction; the two ends stay where they are. Integer
   * coordinates: a remainder is spread one pixel at a time from the start.
   * axis: horizontal | vertical
   */
  distributeSelected(axis) {
    const sel = this.selectedElements();
    if (sel.length < 3) return err('NEED_THREE');
    const horizontal = axis === 'horizontal';
    if (!horizontal && axis !== 'vertical') throw new Error(`unknown axis ${axis}`);
    const pos = horizontal ? 'x' : 'y';
    const size = horizontal ? 'width' : 'height';
    const order = [...sel].sort((a, b) => a[pos] - b[pos] || this.indexOf(a.id) - this.indexOf(b.id));
    const first = order[0];
    const last = order[order.length - 1];
    const span = last[pos] + last[size] - first[pos];
    const total = order.reduce((s, e) => s + e[size], 0);
    const gaps = order.length - 1;
    const free = span - total;
    const gap = Math.floor(free / gaps);
    let extra = free - gap * gaps;
    const target = new Map();
    let at = first[pos];
    order.forEach((e, i) => {
      if (i === order.length - 1) {
        target.set(e.id, last[pos]);
        return;
      }
      target.set(e.id, at);
      at += e[size] + gap + (extra > 0 ? 1 : 0);
      if (extra > 0) extra -= 1;
    });
    const doc = cloneLayout(this.doc);
    const limit = horizontal ? doc.width : doc.height;
    for (const e of doc.elements) {
      if (target.has(e.id)) e[pos] = clamp(target.get(e.id), 0, limit - e[size]);
    }
    if (JSON.stringify(doc.elements) === JSON.stringify(this.doc.elements)) return OK;
    return this.commit(doc);
  }

  // -- pointer gestures (drag / resize): one undo step per gesture -----------

  beginGesture() {
    this.gesture = { base: this.doc, selection: [...this.selection], serial: this.serial };
  }

  /** Show a changed layout while dragging (not in the history yet). */
  updateGesture(doc) {
    if (!this.gesture) return;
    this.doc = doc;
    this.emit('gesture');
  }

  /** Finish: one undo step when something changed. */
  endGesture() {
    const g = this.gesture;
    if (!g) return false;
    this.gesture = null;
    if (JSON.stringify(this.doc) === JSON.stringify(g.base)) {
      this.doc = g.base;
      this.emit('change');
      return false;
    }
    const doc = this.doc;
    this.doc = g.base;
    this.serial = g.serial;
    this.commit(doc, this.selection);
    return true;
  }

  cancelGesture() {
    const g = this.gesture;
    if (!g) return;
    this.gesture = null;
    this.doc = g.base;
    this.emit('change');
  }
}

// ---------------------------------------------------------------------------
// Pure layout transforms used by gestures (and tests)
// ---------------------------------------------------------------------------

/** Copy of layout with the elements `ids` moved by (dx, dy) (no checks). */
export function movedLayout(layout, ids, dx, dy) {
  const set = new Set(ids);
  const doc = cloneLayout(layout);
  for (const e of doc.elements) {
    if (set.has(e.id)) {
      e.x += dx;
      e.y += dy;
    }
  }
  return doc;
}

/**
 * Drag result: the grabbed element snaps to the grid, the others move by the
 * same amount, and the group stays inside the canvas.
 */
export function dragLayout(base, ids, grabbedId, dx, dy, grid) {
  const set = new Set(ids);
  const moving = base.elements.filter((e) => set.has(e.id));
  const grabbed = moving.find((e) => e.id === grabbedId) ?? moving[0];
  if (!grabbed) return base;
  let mx = Math.round(dx);
  let my = Math.round(dy);
  if (grid > 1) {
    mx = snap(grabbed.x + dx, grid) - grabbed.x;
    my = snap(grabbed.y + dy, grid) - grabbed.y;
  }
  const d = clampGroupDelta(base, moving, mx, my);
  return movedLayout(base, ids, d.dx, d.dy);
}

/**
 * Resize result for one element. handle: n, s, e, w, ne, nw, se, sw.
 * Moved edges snap to the grid; the size stays at least the recommended
 * minimum (16 px, or the canvas when smaller) and inside the canvas.
 */
export function resizeLayout(base, id, handle, dx, dy, grid, minSize = RECOMMENDED_MIN_SIZE) {
  const index = base.elements.findIndex((e) => e.id === id);
  if (index < 0) return base;
  const e = base.elements[index];
  let left = e.x;
  let top = e.y;
  let right = e.x + e.width;
  let bottom = e.y + e.height;
  const g = grid > 1 ? grid : 1;
  const minW = Math.min(minSize, base.width);
  const minH = Math.min(minSize, base.height);
  if (handle.includes('w')) left = clamp(snap(left + dx, g), 0, right - minW);
  if (handle.includes('e')) right = clamp(snap(right + dx, g), left + minW, base.width);
  if (handle.includes('n')) top = clamp(snap(top + dy, g), 0, bottom - minH);
  if (handle.includes('s')) bottom = clamp(snap(bottom + dy, g), top + minH, base.height);
  // A minimum that does not fit (element at the canvas edge): keep inside.
  if (right - left < minW) {
    if (handle.includes('w')) left = Math.max(0, right - minW);
    else right = Math.min(base.width, left + minW);
  }
  if (bottom - top < minH) {
    if (handle.includes('n')) top = Math.max(0, bottom - minH);
    else bottom = Math.min(base.height, top + minH);
  }
  const doc = cloneLayout(base);
  Object.assign(doc.elements[index], { x: left, y: top, width: right - left, height: bottom - top });
  return doc;
}
