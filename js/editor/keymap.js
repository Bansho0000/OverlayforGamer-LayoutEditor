// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Browser input -> input ID of the custom layout, from the shared input table
// (data/custom/inputs.json, copied to js/data/inputs.js). See
// Docs/custom-layout/input-map.md. Nothing is guessed: a key that is not in
// the table for the chosen keyboard layout (US / JIS) is reported as
// "unmapped" so the user picks it from the list instead.

import inputsData from '../data/inputs.js';

export const KEYBOARD_LAYOUTS = Object.freeze(inputsData.keyboardLayouts.map((l) => l.id));

/**
 * @param {object} data the input table (default: js/data/inputs.js)
 */
export function buildKeymap(data = inputsData) {
  const byCode = {};
  for (const layout of data.keyboardLayouts) byCode[layout.id] = new Map();
  const mouseButtons = new Map();
  const wheel = { up: null, down: null };
  const padButtons = new Map();
  const inputs = new Map();
  for (const input of data.inputs) {
    inputs.set(input.id, input);
    const b = input.browser;
    if (!b.capturable) continue; // e.g. Windows keys: chosen from the list only
    if (b.codes) {
      for (const [layout, code] of Object.entries(b.codes)) {
        if (code !== null && byCode[layout]) byCode[layout].set(code, input.id);
      }
    }
    if (Number.isInteger(b.mouseButton)) mouseButtons.set(b.mouseButton, input.id);
    if (typeof b.wheel === 'string') {
      if (b.wheel.includes('< 0')) wheel.up = input.id;
      else if (b.wheel.includes('> 0')) wheel.down = input.id;
    }
    if (Number.isInteger(b.gamepadButton)) padButtons.set(b.gamepadButton, input.id);
  }
  const jisUnsupported = new Map((data.jisUnsupportedKeys ?? []).map((k) => [k.code, k]));
  return { byCode, mouseButtons, wheel, padButtons, inputs, jisUnsupported };
}

/**
 * Input ID for a KeyboardEvent.code, or null when the key cannot be
 * identified for this keyboard layout.
 */
export function inputForKeyCode(keymap, layout, code) {
  const table = keymap.byCode[layout];
  if (!table || typeof code !== 'string' || code === '') return null;
  return table.get(code) ?? null;
}

/** Input ID for MouseEvent.button (0 left, 1 middle, 2 right, 3 back, 4 forward), or null. */
export function inputForMouseButton(keymap, button) {
  return keymap.mouseButtons.get(button) ?? null;
}

/** Input ID for WheelEvent.deltaY (< 0 up, > 0 down), or null for 0 / horizontal only. */
export function inputForWheel(keymap, deltaY) {
  if (!(typeof deltaY === 'number') || deltaY === 0 || Number.isNaN(deltaY)) return null;
  return deltaY < 0 ? keymap.wheel.up : keymap.wheel.down;
}

/** Input ID for a Gamepad API button index (standard mapping), or null. */
export function inputForPadButton(keymap, index) {
  return keymap.padButtons.get(index) ?? null;
}

/** Trigger threshold, same as the plugin (pressed above 0.5). */
export const PAD_TRIGGER_THRESHOLD = 0.5;

/**
 * Pressed button indexes of a Gamepad API button list. Triggers (6, 7) use
 * the analog value like the plugin; other buttons use `pressed`.
 * @param {ArrayLike<{pressed: boolean, value: number}>} buttons
 */
export function pressedPadIndexes(buttons) {
  const out = [];
  if (!buttons) return out;
  for (let i = 0; i < buttons.length; i += 1) {
    const b = buttons[i];
    if (!b) continue;
    const down = i === 6 || i === 7 ? b.value > PAD_TRIGGER_THRESHOLD : b.pressed === true;
    if (down) out.push(i);
  }
  return out;
}

/** Deadzone for the web press test of stick inputs (same default as the plugin). */
export const STICK_DEADZONE = 0.15;

/**
 * 2D axis for `pad.arcade_stick` from a Gamepad API object: D-pad (12..15)
 * takes priority, otherwise left stick axes[0..1] clamped to the unit circle.
 */
export function arcadeStickAxis(pad) {
  if (!pad) return { x: 0, y: 0 };
  const down = new Set(pressedPadIndexes(pad.buttons));
  const dx = (down.has(15) ? 1 : 0) - (down.has(14) ? 1 : 0);
  const dy = (down.has(13) ? 1 : 0) - (down.has(12) ? 1 : 0);
  if (dx !== 0 || dy !== 0) {
    const m = Math.hypot(dx, dy);
    return { x: dx / m, y: dy / m };
  }
  const ax = Number(pad.axes?.[0] ?? 0);
  const ay = Number(pad.axes?.[1] ?? 0);
  const mag = Math.hypot(ax, ay);
  if (!(mag >= STICK_DEADZONE)) return { x: 0, y: 0 };
  return mag > 1 ? { x: ax / mag, y: ay / mag } : { x: ax, y: ay };
}
