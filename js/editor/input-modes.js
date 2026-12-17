// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// How the editor treats keyboard / mouse / gamepad input (requirements 4.1,
// "キー入力の扱い"). Exactly one of four states is active:
//
//   edit       normal editing: selection, delete, undo/redo shortcuts. Never
//              assigns or lights an input.
//   assign     waiting for a key: the next known input is assigned to the
//              selected element, then back to edit. Delete is assigned like
//              any other key (it never deletes an element). Esc cancels.
//   pressTest  only lights the elements of the pressed inputs. Never moves,
//              edits or assigns anything. Esc ends it.
//   text       a text / number field has the focus: the field gets the keys.
//
// IME composition (isComposing / keyCode 229) is always ignored. Losing the
// window focus, hiding the tab or leaving a mode drops every held input,
// wheel flash and timer, so nothing stays pressed afterwards.
//
// No DOM here: the page passes plain event fields in and acts on the returned
// action, so the rules are tested with node --test.

import { buildKeymap, inputForKeyCode, inputForMouseButton, inputForPadButton, inputForWheel } from './keymap.js';

export const MODES = Object.freeze({ EDIT: 'edit', ASSIGN: 'assign', PRESS_TEST: 'pressTest', TEXT: 'text' });

/** Wheel inputs light for this long after the last notch (requirements chapter 2). */
export const WHEEL_FLASH_MS = 120;

function isImeEvent(ev) {
  return ev.isComposing === true || ev.keyCode === 229 || ev.key === 'Process';
}

/** Editing shortcut for a key in the edit state, or null. */
export function editShortcut(ev) {
  const mod = ev.ctrlKey === true || ev.metaKey === true;
  const key = typeof ev.key === 'string' ? ev.key : '';
  const lower = key.length === 1 ? key.toLowerCase() : key;
  if (mod && !ev.altKey) {
    if (lower === 'z' && ev.shiftKey) return { name: 'redo' };
    if (lower === 'z') return { name: 'undo' };
    if (lower === 'y') return { name: 'redo' };
    if (lower === 'd') return { name: 'duplicate' };
    if (lower === 'a') return { name: 'selectAll' };
    if (lower === 's') return { name: 'export' };
    if (lower === 'o') return { name: 'open' };
    return null;
  }
  if (ev.altKey) return null;
  if (key === 'Delete' || key === 'Backspace') return { name: 'delete' };
  if (key === 'Escape') return { name: 'deselect' };
  const step = ev.shiftKey ? 'grid' : 1;
  if (key === 'ArrowLeft') return { name: 'nudge', dx: -1, dy: 0, step };
  if (key === 'ArrowRight') return { name: 'nudge', dx: 1, dy: 0, step };
  if (key === 'ArrowUp') return { name: 'nudge', dx: 0, dy: -1, step };
  if (key === 'ArrowDown') return { name: 'nudge', dx: 0, dy: 1, step };
  return null;
}

export class InputModeController {
  /**
   * @param {object} [options]
   * @param {object} [options.keymap] from buildKeymap()
   * @param {() => number} [options.now]
   * @param {(fn: Function, ms: number) => any} [options.setTimer]
   * @param {(id: any) => void} [options.clearTimer]
   * @param {() => void} [options.onChange] called when the lit inputs or the mode change
   */
  constructor(options = {}) {
    this.keymap = options.keymap ?? buildKeymap();
    this.now = options.now ?? (() => Date.now());
    this.setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = options.clearTimer ?? ((id) => clearTimeout(id));
    this.onChange = options.onChange ?? (() => {});
    this.mode = MODES.EDIT;
    this.device = 'keyboardMouse';
    this.keyboardLayout = 'us';
    this.held = new Map(); // source ("k:KeyW", "m:0", "p:3") -> input ID
    this.wheelFlash = new Map(); // input ID -> { until, timer }
    this.sample = new Set(); // inputs lit by the click preview (edit state)
    this.padDown = new Set(); // pad button indexes down at the last poll
    this.stickAxes = new Map(); // input ID -> {x, y} while in press test
  }

  // -- state ---------------------------------------------------------------

  /** Live stick axis {x, y} for an input ID, or null when centred / inactive. */
  stickAxisFor(inputId) {
    return this.stickAxes.get(inputId) ?? null;
  }

  /** Inputs that are lit now (held keys / buttons, wheel flashes, click preview). */
  litInputs() {
    const out = new Set(this.sample);
    for (const id of this.held.values()) out.add(id);
    for (const id of this.wheelFlash.keys()) out.add(id);
    return out;
  }

  isLit(inputId) {
    return this.litInputs().has(inputId);
  }

  /** Number of running timers (tests: nothing must stay behind). */
  pendingTimers() {
    return this.wheelFlash.size;
  }

  setDevice(device) {
    if (device !== this.device) {
      this.device = device;
      this.clearInputs();
    }
  }

  setKeyboardLayout(layout) {
    if (layout !== this.keyboardLayout) {
      this.keyboardLayout = layout;
      this.clearInputs();
    }
  }

  /** Drop every held input, wheel flash, timer and click preview. */
  clearInputs() {
    const had = this.held.size + this.wheelFlash.size + this.sample.size + this.stickAxes.size > 0;
    this.held.clear();
    for (const { timer } of this.wheelFlash.values()) this.clearTimer(timer);
    this.wheelFlash.clear();
    this.sample.clear();
    this.padDown.clear();
    this.stickAxes.clear();
    if (had) this.onChange();
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this.clearInputs();
    this.mode = mode;
    this.onChange();
  }

  // -- transitions ---------------------------------------------------------

  /** Start "press a key to assign". Leaves the press test. */
  startAssign() {
    this.setMode(MODES.ASSIGN);
    return true;
  }

  cancelAssign() {
    if (this.mode === MODES.ASSIGN) this.setMode(MODES.EDIT);
  }

  startPressTest() {
    this.setMode(MODES.PRESS_TEST);
  }

  stopPressTest() {
    if (this.mode === MODES.PRESS_TEST) this.setMode(MODES.EDIT);
  }

  togglePressTest() {
    if (this.mode === MODES.PRESS_TEST) this.stopPressTest();
    else this.startPressTest();
    return this.mode === MODES.PRESS_TEST;
  }

  /**
   * A text / number field got the focus: assign and press test end.
   * @returns {string|null} the mode that was cancelled ("assign" | "pressTest") or null
   */
  focusText() {
    const before = this.mode;
    this.setMode(MODES.TEXT);
    return before === MODES.ASSIGN || before === MODES.PRESS_TEST ? before : null;
  }

  /** The text field lost the focus (to something that is not a text field). */
  blurText() {
    if (this.mode === MODES.TEXT) this.setMode(MODES.EDIT);
  }

  /**
   * The window lost the focus or the tab was hidden. Held inputs, flashes and
   * timers are dropped; waiting for a key is cancelled. The press test stays
   * on but starts again from "nothing pressed".
   * @returns {boolean} true when an assignment was cancelled
   */
  suspend() {
    if (this.mode === MODES.ASSIGN) {
      this.setMode(MODES.EDIT);
      return true;
    }
    this.clearInputs();
    return false;
  }

  // -- click preview (edit state) -------------------------------------------

  /** Light these inputs while the preview button is held. */
  setSample(inputIds) {
    if (this.mode !== MODES.EDIT) return false;
    this.sample = new Set(inputIds);
    this.onChange();
    return true;
  }

  clearSample() {
    if (this.sample.size === 0) return;
    this.sample.clear();
    this.onChange();
  }

  // -- events --------------------------------------------------------------

  /**
   * @param {{code?: string, key?: string, ctrlKey?: boolean, metaKey?: boolean,
   *          shiftKey?: boolean, altKey?: boolean, isComposing?: boolean,
   *          keyCode?: number, repeat?: boolean}} ev
   * @returns {{type: string, preventDefault?: boolean, input?: string, code?: string, name?: string}}
   */
  keyDown(ev) {
    if (isImeEvent(ev)) return { type: 'ignore', reason: 'ime' };
    switch (this.mode) {
      case MODES.TEXT:
        return { type: 'ignore', reason: 'text' };
      case MODES.ASSIGN: {
        if (ev.key === 'Escape' || ev.code === 'Escape') {
          this.setMode(MODES.EDIT);
          return { type: 'assignCancelled', preventDefault: true };
        }
        if (this.device !== 'keyboardMouse') return { type: 'needPadButton', preventDefault: true };
        const input = inputForKeyCode(this.keymap, this.keyboardLayout, ev.code);
        if (input === null) {
          const jis = this.keyboardLayout === 'jis' ? this.keymap.jisUnsupported.get(ev.code) : undefined;
          return { type: 'unmapped', code: ev.code ?? '', jisUnsupported: jis ?? null, preventDefault: true };
        }
        this.setMode(MODES.EDIT);
        return { type: 'assigned', input, preventDefault: true };
      }
      case MODES.PRESS_TEST: {
        if (ev.key === 'Escape' || ev.code === 'Escape') {
          this.setMode(MODES.EDIT);
          return { type: 'pressTestStopped', preventDefault: true };
        }
        if (this.device !== 'keyboardMouse') return { type: 'ignore', preventDefault: true };
        const input = inputForKeyCode(this.keymap, this.keyboardLayout, ev.code);
        if (input === null) return { type: 'ignore', reason: 'unmapped', preventDefault: true };
        const key = `k:${ev.code}`;
        if (!this.held.has(key)) {
          this.held.set(key, input);
          this.onChange();
        }
        return { type: 'lit', input, preventDefault: true };
      }
      default: {
        const shortcut = editShortcut(ev);
        if (shortcut) return { type: 'shortcut', ...shortcut, preventDefault: true };
        return { type: 'ignore' };
      }
    }
  }

  keyUp(ev) {
    if (this.mode !== MODES.PRESS_TEST) return { type: 'ignore' };
    const key = `k:${ev.code}`;
    if (this.held.delete(key)) {
      this.onChange();
      return { type: 'released', preventDefault: true };
    }
    return { type: 'ignore', preventDefault: true };
  }

  /** A mouse button went down (in the press test: anywhere; while assigning: inside the capture area). */
  mouseDown(button) {
    if (this.device !== 'keyboardMouse') return { type: 'ignore' };
    const input = inputForMouseButton(this.keymap, button);
    if (this.mode === MODES.ASSIGN) {
      if (input === null) return { type: 'unmapped', code: `mouse${button}`, preventDefault: true };
      this.setMode(MODES.EDIT);
      return { type: 'assigned', input, preventDefault: true };
    }
    if (this.mode === MODES.PRESS_TEST && input !== null) {
      this.held.set(`m:${button}`, input);
      this.onChange();
      return { type: 'lit', input, preventDefault: button !== 0 };
    }
    return { type: 'ignore' };
  }

  mouseUp(button) {
    if (this.mode !== MODES.PRESS_TEST) return { type: 'ignore' };
    if (this.held.delete(`m:${button}`)) this.onChange();
    return { type: 'released', preventDefault: button !== 0 };
  }

  /** WheelEvent.deltaY. Lights the direction for 120 ms after the last notch. */
  wheel(deltaY) {
    if (this.device !== 'keyboardMouse') return { type: 'ignore' };
    const input = inputForWheel(this.keymap, deltaY);
    if (input === null) return { type: 'ignore' };
    if (this.mode === MODES.ASSIGN) {
      this.setMode(MODES.EDIT);
      return { type: 'assigned', input, preventDefault: true };
    }
    if (this.mode !== MODES.PRESS_TEST) return { type: 'ignore' };
    const old = this.wheelFlash.get(input);
    if (old) this.clearTimer(old.timer);
    const until = this.now() + WHEEL_FLASH_MS;
    const timer = this.setTimer(() => this.wheelTimeout(input, until), WHEEL_FLASH_MS);
    this.wheelFlash.set(input, { until, timer });
    if (!old) this.onChange();
    return { type: 'lit', input, preventDefault: true };
  }

  wheelTimeout(input, until) {
    const entry = this.wheelFlash.get(input);
    if (!entry || entry.until !== until) return;
    this.wheelFlash.delete(input);
    this.onChange();
  }

  /**
   * Gamepad poll result (button indexes that are down now). Used only while
   * assigning or in the press test, and only for gamepad layouts.
   */
  padState(indexes, sticks = null) {
    if (this.device !== 'gamepad') return { type: 'ignore' };
    const now = new Set(indexes);
    const fresh = [...now].filter((i) => !this.padDown.has(i));
    this.padDown = now;
    if (this.mode === MODES.ASSIGN) {
      for (const i of fresh) {
        const input = inputForPadButton(this.keymap, i);
        if (input !== null) {
          this.setMode(MODES.EDIT);
          return { type: 'assigned', input };
        }
      }
      return { type: 'ignore' };
    }
    if (this.mode !== MODES.PRESS_TEST) return { type: 'ignore' };
    let changed = false;
    for (const key of [...this.held.keys()]) {
      if (key.startsWith('p:') && !now.has(Number(key.slice(2)))) {
        this.held.delete(key);
        changed = true;
      }
    }
    for (const i of now) {
      const input = inputForPadButton(this.keymap, i);
      if (input !== null && !this.held.has(`p:${i}`)) {
        this.held.set(`p:${i}`, input);
        changed = true;
      }
    }
    if (sticks) {
      for (const [id, axis] of Object.entries(sticks)) {
        const prev = this.stickAxes.get(id);
        const ax = axis ? Math.round(axis.x * 100) / 100 : 0;
        const ay = axis ? Math.round(axis.y * 100) / 100 : 0;
        if (ax === 0 && ay === 0) {
          if (prev) {
            this.stickAxes.delete(id);
            changed = true;
          }
        } else if (!prev || prev.x !== ax || prev.y !== ay) {
          this.stickAxes.set(id, { x: ax, y: ay });
          changed = true;
        }
      }
    }
    if (changed) this.onChange();
    return { type: changed ? 'lit' : 'ignore' };
  }

  /** True while the page should poll the gamepads. */
  wantsGamepad() {
    return this.device === 'gamepad' && (this.mode === MODES.ASSIGN || this.mode === MODES.PRESS_TEST);
  }
}
