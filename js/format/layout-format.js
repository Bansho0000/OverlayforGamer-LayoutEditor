// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Custom layout file (.ofg.json), format versions 1 and 2: read (bytes -> checked
// layout or error code + location) and write (layout -> canonical UTF-8
// bytes without BOM). Same rules and results as the plugin
// (src/logic/custom-layout-format.cpp); both are tested with the shared
// samples in tests/custom-layout/. Rules: Docs/custom-layout/format-v1.md.

import inputsData from '../data/inputs.js';
import { makeError } from './errors.js';
import { MAX_FILE_BYTES, findMember, pointerEscape, readJsonDocument } from './strict-json.js';

export { MAX_FILE_BYTES };
// Version 1: the layout only. Version 2 adds the look chosen when the file
// was written (style, color). Layouts kept in the editor are version 1;
// files written for the user are version 2.
export const FORMAT_VERSION = 1;
export const FORMAT_VERSION_WITH_LOOK = 2;
export const LATEST_FORMAT_VERSION = 2;
export const DEVICES = Object.freeze(['keyboardMouse', 'gamepad']);
export const LIMITS = Object.freeze({
  canvasMax: 4096,
  coordinateMax: 4095,
  elementSizeMax: 4096,
  labelSizeMin: 1,
  labelSizeMax: 512,
  elementsMax: 256,
  nameMax: 64, // code points
  labelMax: 64, // code points
  idMax: 64,
  lookIdMax: 64, // style / color IDs
});

const ROOT_KEYS_V1 = ['formatVersion', 'name', 'device', 'width', 'height', 'elements'];
const ROOT_KEYS_V2 = ['formatVersion', 'name', 'device', 'style', 'color', 'width', 'height', 'elements'];
const ELEMENT_KEYS = ['id', 'type', 'shape', 'input', 'label', 'labelSize', 'x', 'y', 'width', 'height'];

/** Input ID -> device ("keyboardMouse" | "gamepad"), from data/custom/inputs.json. */
export const INPUT_DEVICES = new Map(inputsData.inputs.map((input) => [input.id, input.device]));
/** Input ID -> element type ("button" | "stick"), from data/custom/inputs.json. */
export const INPUT_TYPES = new Map(inputsData.inputs.map((input) => [input.id, input.elementType === 'stick' ? 'stick' : 'button']));

/** Number of Unicode code points (a surrogate pair counts once). */
export function codePointLength(text) {
  let count = 0;
  for (const _ of text) count += 1;
  return count;
}

const CONTROL = /[\u0000-\u001f\u007f]/;
const PLAIN_INTEGER = /^(0|[1-9][0-9]*)$/;
const ID_CHARS = /^[A-Za-z0-9_-]*$/;

class Invalid {
  constructor(error) {
    this.error = error;
  }
}

function fail(code, path, offset, edge) {
  throw new Invalid(makeError(code, path, offset, edge));
}

function checkInteger(v, path, min, max) {
  if (v.kind !== 'number') fail('TYPE_MISMATCH', path, v.offset);
  if (!PLAIN_INTEGER.test(v.text)) fail('NUMBER_FORMAT', path, v.offset);
  // The range is checked on the text first, so a long number is never
  // converted (every limit has 4 digits or less).
  if (v.text.length > 9) fail('OUT_OF_RANGE', path, v.offset);
  const value = Number(v.text);
  if (value < min || value > max) fail('OUT_OF_RANGE', path, v.offset);
  return value;
}

function getInteger(object, key, path, min, max) {
  const v = findMember(object, key);
  if (v === undefined) fail('MISSING_FIELD', path, object.offset);
  return checkInteger(v, path, min, max);
}

function getString(object, key, path) {
  const v = findMember(object, key);
  if (v === undefined) fail('MISSING_FIELD', path, object.offset);
  if (v.kind !== 'string') fail('TYPE_MISMATCH', path, v.offset);
  return v.text;
}

// Length in code points, then control characters.
function checkText(object, key, path, min, max) {
  const v = findMember(object, key);
  const len = codePointLength(v.text);
  if (len < min || len > max) fail('STRING_LENGTH', path, v.offset);
  if (CONTROL.test(v.text)) fail('CONTROL_CHAR', path, v.offset);
}

function checkUnknownKeys(object, allowed, base) {
  for (let i = 0; i < object.keys.length; i += 1) {
    if (!allowed.includes(object.keys[i])) {
      fail('UNKNOWN_FIELD', `${base}/${pointerEscape(object.keys[i])}`, object.keyOffsets[i]);
    }
  }
}

// "style" / "color" (version 2): 1-64 characters, the same characters as element IDs.
function getLookId(root, key) {
  const path = `/${key}`;
  const value = getString(root, key, path);
  const node = findMember(root, key);
  const len = codePointLength(value);
  if (len < 1 || len > LIMITS.lookIdMax) fail('STRING_LENGTH', path, node.offset);
  if (!ID_CHARS.test(value)) fail('INVALID_ID', path, node.offset);
  return value;
}

function validateElement(v, index, layout, ids) {
  const base = `/elements/${index}`;
  if (v.kind !== 'object') fail('TYPE_MISMATCH', base, v.offset);
  checkUnknownKeys(v, ELEMENT_KEYS, base);

  const id = getString(v, 'id', `${base}/id`);
  const idNode = findMember(v, 'id');
  const idLen = codePointLength(id);
  if (idLen < 1 || idLen > LIMITS.idMax) fail('STRING_LENGTH', `${base}/id`, idNode.offset);
  if (!ID_CHARS.test(id)) fail('INVALID_ID', `${base}/id`, idNode.offset);
  if (ids.has(id)) fail('DUPLICATE_ID', `${base}/id`, idNode.offset);
  ids.add(id);

  const type = getString(v, 'type', `${base}/type`);
  if (type !== 'button' && type !== 'stick') fail('UNKNOWN_ELEMENT_TYPE', `${base}/type`, findMember(v, 'type').offset);

  let shape;
  const shNode = findMember(v, 'shape');
  if (shNode !== undefined) {
    if (shNode.kind !== 'string') fail('TYPE_MISMATCH', `${base}/shape`, shNode.offset);
    if (shNode.text !== 'rect' && shNode.text !== 'circle') fail('UNKNOWN_SHAPE', `${base}/shape`, shNode.offset);
    shape = shNode.text;
  }

  const input = getString(v, 'input', `${base}/input`);
  const device = INPUT_DEVICES.get(input);
  if (device === undefined) fail('UNKNOWN_INPUT', `${base}/input`, findMember(v, 'input').offset);
  if (device !== layout.device || INPUT_TYPES.get(input) !== type) {
    fail('INPUT_DEVICE_MISMATCH', `${base}/input`, findMember(v, 'input').offset);
  }

  const label = getString(v, 'label', `${base}/label`);
  checkText(v, 'label', `${base}/label`, 0, LIMITS.labelMax);
  const element = { id, type };
  if (shape !== undefined) element.shape = shape;
  element.input = input;
  element.label = label;
  const size = findMember(v, 'labelSize');
  if (size !== undefined) {
    element.labelSize = checkInteger(size, `${base}/labelSize`, LIMITS.labelSizeMin, LIMITS.labelSizeMax);
  }

  element.x = getInteger(v, 'x', `${base}/x`, 0, LIMITS.coordinateMax);
  element.y = getInteger(v, 'y', `${base}/y`, 0, LIMITS.coordinateMax);
  element.width = getInteger(v, 'width', `${base}/width`, 1, LIMITS.elementSizeMax);
  element.height = getInteger(v, 'height', `${base}/height`, 1, LIMITS.elementSizeMax);
  if (element.x + element.width > layout.width) fail('OUT_OF_CANVAS', base, v.offset, 'right');
  if (element.y + element.height > layout.height) fail('OUT_OF_CANVAS', base, v.offset, 'bottom');
  return element;
}

function validate(root, options) {
  if (root.kind !== 'object') fail('TYPE_MISMATCH', '', root.offset);
  // formatVersion first: a newer file must say "newer version", not "unknown member".
  const version = findMember(root, 'formatVersion');
  if (version === undefined) fail('MISSING_FIELD', '/formatVersion', root.offset);
  if (version.kind !== 'number') fail('TYPE_MISMATCH', '/formatVersion', version.offset);
  if (!PLAIN_INTEGER.test(version.text)) fail('NUMBER_FORMAT', '/formatVersion', version.offset);
  if (version.text !== '1' && version.text !== '2') fail('UNSUPPORTED_VERSION', '/formatVersion', version.offset);
  const withLook = version.text === '2';
  checkUnknownKeys(root, withLook ? ROOT_KEYS_V2 : ROOT_KEYS_V1, '');

  const layout = { formatVersion: withLook ? FORMAT_VERSION_WITH_LOOK : FORMAT_VERSION };
  layout.name = getString(root, 'name', '/name');
  checkText(root, 'name', '/name', 1, LIMITS.nameMax);
  layout.device = getString(root, 'device', '/device');
  if (!DEVICES.includes(layout.device)) fail('UNKNOWN_DEVICE', '/device', findMember(root, 'device').offset);
  if (withLook) {
    layout.style = getLookId(root, 'style');
    layout.color = getLookId(root, 'color');
  }
  layout.width = getInteger(root, 'width', '/width', 1, LIMITS.canvasMax);
  layout.height = getInteger(root, 'height', '/height', 1, LIMITS.canvasMax);

  const elements = findMember(root, 'elements');
  if (elements === undefined) fail('MISSING_FIELD', '/elements', root.offset);
  if (elements.kind !== 'array') fail('TYPE_MISMATCH', '/elements', elements.offset);
  if (elements.items.length === 0 && !options.allowEmptyElements) {
    fail('ELEMENTS_EMPTY', '/elements', elements.offset);
  }
  // The count is checked before any element is converted.
  if (elements.items.length > LIMITS.elementsMax) fail('TOO_MANY_ELEMENTS', '/elements', elements.offset);
  const ids = new Set();
  layout.elements = elements.items.map((item, i) => validateElement(item, i, layout, ids));
  return layout;
}

/**
 * Read a layout file.
 * @param {Uint8Array} bytes the file exactly as read (no decoding before)
 * @param {{allowEmptyElements?: boolean}} [options] allowEmptyElements: accept
 *   "elements": [] (only for a draft kept in the browser)
 * @returns {{ok: true, layout: object} | {ok: false, error: import('./errors.js').LayoutError}}
 */
export function parseLayout(bytes, options = {}) {
  const json = readJsonDocument(bytes);
  if (!json.ok) return json;
  try {
    return { ok: true, layout: validate(json.root, { allowEmptyElements: options.allowEmptyElements === true }) };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.error };
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Writer
// ---------------------------------------------------------------------------

function jsonString(text) {
  let out = '"';
  for (const ch of text) {
    const c = ch.codePointAt(0);
    if (ch === '"') out += '\\"';
    else if (ch === '\\') out += '\\\\';
    else if (c < 0x20) out += `\\u${c.toString(16).padStart(4, '0')}`;
    else out += ch;
  }
  return `${out}"`;
}

const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

function textField(object, key, path) {
  const value = object[key];
  if (value === undefined) fail('MISSING_FIELD', path, null);
  if (typeof value !== 'string') fail('TYPE_MISMATCH', path, null);
  // A JS string can hold a lone surrogate; UTF-8 cannot.
  if (LONE_SURROGATE.test(value)) fail('UTF8_INVALID', path, null);
  return jsonString(value);
}

function numberField(object, key, path) {
  const value = object[key];
  if (value === undefined) fail('MISSING_FIELD', path, null);
  if (typeof value !== 'number') fail('TYPE_MISMATCH', path, null);
  if (!Number.isInteger(value) || value < 0 || Object.is(value, -0)) fail('NUMBER_FORMAT', path, null);
  if (!Number.isSafeInteger(value)) fail('OUT_OF_RANGE', path, null);
  return String(value);
}

function canonicalText(layout) {
  if (layout === null || typeof layout !== 'object' || Array.isArray(layout)) fail('TYPE_MISMATCH', '', null);
  const version = numberField(layout, 'formatVersion', '/formatVersion');
  const lines = [
    '{',
    `  "formatVersion": ${version},`,
    `  "name": ${textField(layout, 'name', '/name')},`,
    `  "device": ${textField(layout, 'device', '/device')},`,
  ];
  if (layout.formatVersion === FORMAT_VERSION_WITH_LOOK) {
    lines.push(
      `  "style": ${textField(layout, 'style', '/style')},`,
      `  "color": ${textField(layout, 'color', '/color')},`,
    );
  }
  lines.push(
    `  "width": ${numberField(layout, 'width', '/width')},`,
    `  "height": ${numberField(layout, 'height', '/height')},`,
  );
  const { elements } = layout;
  if (elements === undefined) fail('MISSING_FIELD', '/elements', null);
  if (!Array.isArray(elements)) fail('TYPE_MISMATCH', '/elements', null);
  if (elements.length === 0) {
    lines.push('  "elements": []');
  } else {
    lines.push('  "elements": [');
    elements.forEach((e, i) => {
      const base = `/elements/${i}`;
      if (e === null || typeof e !== 'object' || Array.isArray(e)) fail('TYPE_MISMATCH', base, null);
      const parts = [
        `"id": ${textField(e, 'id', `${base}/id`)}`,
        `"type": ${textField(e, 'type', `${base}/type`)}`,
      ];
      if (e.shape !== undefined) parts.push(`"shape": ${textField(e, 'shape', `${base}/shape`)}`);
      parts.push(
        `"input": ${textField(e, 'input', `${base}/input`)}`,
        `"label": ${textField(e, 'label', `${base}/label`)}`,
      );
      if (e.labelSize !== undefined) parts.push(`"labelSize": ${numberField(e, 'labelSize', `${base}/labelSize`)}`);
      parts.push(
        `"x": ${numberField(e, 'x', `${base}/x`)}`,
        `"y": ${numberField(e, 'y', `${base}/y`)}`,
        `"width": ${numberField(e, 'width', `${base}/width`)}`,
        `"height": ${numberField(e, 'height', `${base}/height`)}`,
      );
      lines.push(`    { ${parts.join(', ')} }${i + 1 < elements.length ? ',' : ''}`);
    });
    lines.push('  ]');
  }
  lines.push('}');
  return `${lines.join('\n')}\n`;
}

const utf8Encoder = new TextEncoder();

/**
 * Write a layout in the canonical form (UTF-8, no BOM, LF). Only the members
 * of the layout's format version are written (style and color only in
 * version 2); the result is read back with
 * parseLayout, so the same rules apply as when reading.
 * @param {object} layout { formatVersion, name, device, [style, color,] width, height, elements: [...] }
 * @param {{allowEmptyElements?: boolean}} [options]
 * @returns {{ok: true, bytes: Uint8Array} | {ok: false, error: import('./errors.js').LayoutError}}
 */
export function writeLayout(layout, options = {}) {
  let text;
  try {
    text = canonicalText(layout);
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.error };
    throw e;
  }
  const bytes = utf8Encoder.encode(text);
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, error: makeError('FILE_TOO_LARGE') };
  const check = parseLayout(bytes, options);
  if (!check.ok) return check;
  return { ok: true, bytes };
}
