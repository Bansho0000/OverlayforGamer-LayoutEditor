// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Look of one button of the free custom-layout styles, as a list of SVG
// shapes for the size the button is shown at (dynamic SVG, stage 0 report
// chapter 4). The shapes follow one key of the free skins:
//   standard     data/skins/ow-wasd/parts/key.svg / key_on.svg
//   liquid-glass data/skins/ow-wasd-liquid-glass/parts/key_54.svg / key_54_on.svg
// both drawn for a 54 x 54 key. Small buttons (requirements chapter 6):
//   - corner radius and line widths shrink with the shown size,
//   - below 8 px the inner decorations are left out, below 3 px only a
//     plain rectangle is drawn,
//   - the label shrinks to fit; when even the smallest readable size (6 px)
//     does not fit, it is hidden (the editor lists a warning). The saved
//     values (size, label, labelSize) are never changed by this.
// No DOM here: the page turns the description into SVG elements.

import { codePointLength } from '../format/layout-format.js';

export const DESIGN_SIZE = 54;
/** Smallest label size that is still drawn, in shown pixels (stage 0 report 5.2). */
export const MIN_LABEL_PX = 6;
export const TINY_PX = 3;
export const SMALL_PX = 8;
export const LABEL_FONT_FAMILY = '"Segoe UI", "Yu Gothic UI", "Meiryo", "Hiragino Sans", "Noto Sans CJK JP", sans-serif';
export const LABEL_FONT_WEIGHT = 700;

// ---------------------------------------------------------------------------
// Themes (data from js/data/themes.js)
// ---------------------------------------------------------------------------

export function findStyle(themes, styleId) {
  return themes.styles.find((s) => s.id === styleId) ?? themes.styles.find((s) => s.id === themes.defaultStyle);
}

/** The colour ID kept when the style changes: the same ID when that style has it, else "default". */
export function resolveColorId(themes, styleId, colorId) {
  const style = findStyle(themes, styleId);
  return style.colors.some((c) => c.id === colorId) ? colorId : themes.defaultColor;
}

export function colorVars(themes, styleId, colorId) {
  const style = findStyle(themes, styleId);
  const id = resolveColorId(themes, style.id, colorId);
  return style.colors.find((c) => c.id === id).vars;
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

function round(v) {
  return Math.round(v * 100) / 100;
}

/** Scale of the 54 px design for a button shown at W x H pixels and this zoom. */
export function decorationScale(shownW, shownH, zoom) {
  const shortSide = Math.min(shownW, shownH);
  return Math.min(zoom, shortSide / DESIGN_SIZE);
}

function rect(W, H, inset, radius, attrs) {
  const w = W - 2 * inset;
  const h = H - 2 * inset;
  if (w <= 0 || h <= 0) return null;
  const r = Math.min(radius, w / 2, h / 2);
  return { tag: 'rect', attrs: { x: round(inset), y: round(inset), width: round(w), height: round(h), rx: round(r), ry: round(r), ...attrs } };
}

/** Gradients shared by every liquid-glass button (objectBoundingBox units). */
export function styleDefs(styleId, vars) {
  if (styleId !== 'liquid-glass') return [];
  const g = vars.glassLight;
  const r = vars.rim;
  return [
    { id: 'ofg-sheen', x1: 0, y1: 0, x2: 0, y2: 1, stops: [[0, g, vars.sheenOpacity], [0.45, g, 0]] },
    { id: 'ofg-bounce', x1: 0, y1: 1, x2: 0, y2: 0, stops: [[0, g, vars.bounceOpacity], [0.4, g, 0]] },
    { id: 'ofg-rim', x1: 0, y1: 0, x2: 1, y2: 1, stops: [[0, r, 0.95], [0.3, r, 0.2], [0.62, r, 0.08], [1, r, 0.6]] },
    { id: 'ofg-sheen-on', x1: 0, y1: 0, x2: 0, y2: 1, stops: [[0, g, 0.55], [0.5, g, 0]] },
    { id: 'ofg-rim-on', x1: 0, y1: 0, x2: 1, y2: 1, stops: [[0, r, 1], [0.35, r, 0.55], [0.65, r, 0.35], [1, r, 0.85]] },
  ];
}

/**
 * SVG shapes of one button (coordinates relative to its top left corner).
 * @param {string} styleId "standard" | "liquid-glass"
 * @param {object} vars colour variables of the chosen colour
 * @param {number} W shown width in pixels (logical width x zoom)
 * @param {number} H shown height in pixels
 * @param {number} zoom
 * @param {boolean} pressed
 */
export function buttonShapes(styleId, vars, W, H, zoom, pressed, shape = 'rect') {
  const shortSide = Math.min(W, H);
  const glass = styleId === 'liquid-glass';
  const circle = shape === 'circle';
  if (shortSide < TINY_PX) {
    // Too small for any decoration: a plain rectangle that never sticks out.
    const fill = glass ? (pressed ? vars.press : vars.glassLight) : pressed ? vars.accent : vars.key;
    const opacity = glass ? (pressed ? vars.pressOpacity : '0.35') : '1';
    return [{ tag: 'rect', attrs: { x: 0, y: 0, width: round(W), height: round(H), fill, 'fill-opacity': opacity } }];
  }
  const f = decorationScale(W, H, zoom);
  const small = shortSide < SMALL_PX;
  const fullR = Math.max(W, H);
  const rad = (r) => (circle ? fullR : r);
  const shapes = [];
  const add = (s) => {
    if (s) shapes.push(s);
  };
  if (!glass) {
    if (!pressed) {
      add(rect(W, H, 2 * f, rad(9 * f), { fill: vars.key, stroke: vars.keyBorder, 'stroke-width': round(2 * f) }));
      if (!small) {
        const ix = 6 * f;
        const iy = circle ? 6 * f : 5 * f;
        const w = W - 12 * f;
        const h = circle ? H - 12 * f : H - 14 * f;
        if (w > 0 && h > 0) {
          const r = Math.min(rad(6 * f), w / 2, h / 2);
          shapes.push({
            tag: 'rect',
            attrs: { x: round(ix), y: round(iy), width: round(w), height: round(h), rx: round(r), ry: round(r), fill: vars.keyTop, 'fill-opacity': '0.85' },
          });
        }
      }
    } else {
      if (!small) {
        add(rect(W, H, 3 * f, rad(9 * f), { fill: 'none', stroke: vars.accentGlow, 'stroke-width': round(5 * f), 'stroke-opacity': '0.35' }));
      }
      add(rect(W, H, 2 * f, rad(9 * f), { fill: vars.accent, stroke: vars.accentBorder, 'stroke-width': round(2 * f) }));
    }
    return shapes;
  }
  // Liquid glass
  if (!pressed) {
    add(rect(W, H, 3 * f, rad(15 * f), { fill: vars.keyTint, 'fill-opacity': vars.keyTintOpacity }));
    if (!small) {
      add(rect(W, H, 3 * f, rad(15 * f), { fill: 'url(#ofg-sheen)' }));
      add(rect(W, H, 3 * f, rad(15 * f), { fill: 'url(#ofg-bounce)' }));
      add(rect(W, H, 3 * f, rad(15 * f), { fill: 'none', stroke: vars.glassLight, 'stroke-width': round(5 * f), 'stroke-opacity': vars.edgeOpacity }));
    }
    add(rect(W, H, 3 * f, rad(15 * f), { fill: 'none', stroke: vars.outline, 'stroke-width': round(2.5 * f), 'stroke-opacity': vars.outlineOpacity }));
    add(rect(W, H, 3 * f, rad(15 * f), { fill: 'none', stroke: 'url(#ofg-rim)', 'stroke-width': round(1.5 * f) }));
  } else {
    if (!small) {
      add(rect(W, H, 2.5 * f, rad(15.5 * f), { fill: 'none', stroke: vars.pressGlow, 'stroke-width': round(5 * f), 'stroke-opacity': vars.pressGlowOpacity }));
    }
    add(rect(W, H, 3 * f, rad(15 * f), { fill: vars.press, 'fill-opacity': vars.pressOpacity }));
    if (!small) add(rect(W, H, 3 * f, rad(15 * f), { fill: 'url(#ofg-sheen-on)' }));
    add(rect(W, H, 3 * f, rad(15 * f), { fill: 'none', stroke: vars.outline, 'stroke-width': round(2.5 * f), 'stroke-opacity': vars.outlineOpacity }));
    add(rect(W, H, 3 * f, rad(15 * f), { fill: 'none', stroke: 'url(#ofg-rim-on)', 'stroke-width': round(1.5 * f) }));
  }
  return shapes;
}

/** Arcade stick ball diameter inside a W x H bounding box (matches C++ custom-layout-render.cpp). */
export function stickBallDiameter(W, H) {
  return Math.max(1, Math.round(Math.min(W, H) * 0.5));
}

/** Arcade stick maximum travel inside a W x H bounding box (never leaves the box). */
export function stickTravel(W, H) {
  return Math.min(W, H) * 0.23;
}

/** Static base / gate / dust-washer SVG shapes for a stick element. */
export function stickBaseShapes(styleId, vars, W, H, zoom) {
  const s = Math.min(W, H);
  if (s < TINY_PX) return [];
  const cx = W * 0.5;
  const cy = H * 0.5;
  const f = Math.min(zoom, s / 152);
  const glass = styleId === 'liquid-glass';
  const outerR = Math.max(0.5, s * 0.46);
  const innerR = Math.max(0.5, s * 0.19);
  const small = s < SMALL_PX * 2;
  const shapes = [];
  const circle = (r, attrs) => shapes.push({ tag: 'circle', attrs: { cx: round(cx), cy: round(cy), r: round(r), ...attrs } });

  if (!glass) {
    circle(outerR, { fill: vars.key, 'fill-opacity': '0.75', stroke: vars.keyBorder, 'stroke-width': round(2 * f) });
    if (!small) circle(innerR, { fill: vars.keyTop, 'fill-opacity': '0.9', stroke: vars.keyBorder, 'stroke-width': round(1.5 * f) });
  } else {
    circle(outerR, { fill: vars.keyTint, 'fill-opacity': vars.keyTintOpacity });
    circle(outerR, { fill: 'none', stroke: vars.outline, 'stroke-width': round(2.5 * f), 'stroke-opacity': vars.outlineOpacity });
    circle(outerR, { fill: 'none', stroke: 'url(#ofg-rim)', 'stroke-width': round(1.5 * f) });
    if (!small) circle(innerR, { fill: vars.keyTint, 'fill-opacity': vars.keyTintOpacity, stroke: 'url(#ofg-rim)', 'stroke-width': round(1.2 * f) });
  }
  if (!small) {
    const r0 = outerR - 7 * f;
    const r1 = outerR - 2.5 * f;
    const tickCol = glass ? vars.rim : vars.keyBorder;
    const tickOp = glass ? '0.45' : '0.75';
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      shapes.push({
        tag: 'line',
        attrs: {
          x1: round(cx + dx * r0), y1: round(cy + dy * r0),
          x2: round(cx + dx * r1), y2: round(cy + dy * r1),
          stroke: tickCol, 'stroke-width': round(1.8 * f), 'stroke-opacity': tickOp, 'stroke-linecap': 'round',
        },
      });
    }
  }
  return shapes;
}

// ---------------------------------------------------------------------------
// Label
// ---------------------------------------------------------------------------

/** Automatic label size (logical px): like the free skins, 28 for one letter and 18 for words on a 54 px key. */
export function autoLabelSize(label, height) {
  const factor = codePointLength(label) <= 1 ? 0.52 : 0.34;
  return Math.max(1, Math.min(512, Math.round(height * factor)));
}

/**
 * Label size for a button shown at this zoom.
 * @param {{label: string, labelSize?: number, width: number, height: number}} element
 * @param {number} zoom
 * @param {(text: string, px: number) => number} measure width of the text in px at this font size
 * @returns {{hidden: boolean, reason: null|'empty'|'tooSmall', fontPx: number}}
 */
export function fitLabel(element, zoom, measure, minPx = MIN_LABEL_PX) {
  const { label } = element;
  if (label === '') return { hidden: true, reason: 'empty', fontPx: 0 };
  const W = element.width * zoom;
  const H = element.height * zoom;
  const base = element.labelSize ?? autoLabelSize(label, element.height);
  let px = base * zoom;
  const padX = Math.max(1, Math.min(W * 0.1, 8 * zoom));
  const availW = W - 2 * padX;
  const availH = H * 0.8;
  if (availW <= 0 || availH <= 0) return { hidden: true, reason: 'tooSmall', fontPx: 0 };
  const width = measure(label, px);
  if (width > availW) px *= availW / width;
  px = Math.min(px, availH);
  px = Math.floor(px * 10) / 10;
  if (px < minPx) return { hidden: true, reason: 'tooSmall', fontPx: 0 };
  return { hidden: false, reason: null, fontPx: px };
}

/** True when a non-empty label is hidden at 100 % (the size OBS uses by default). */
export function labelHiddenAt100(element, measure) {
  const r = fitLabel(element, 1, measure);
  return r.hidden && r.reason === 'tooSmall';
}

/**
 * Everything needed to draw one button.
 * @returns {{x, y, width, height, shapes, label: null | {x, y, fontPx, fill, text}, labelHidden: boolean}}
 */
export function describeButton(element, { styleId, vars, zoom, pressed, stickAxis = null, measure }) {
  const W = element.width * zoom;
  const H = element.height * zoom;
  const fit = fitLabel(element, zoom, measure);
  if (element.type === 'stick') {
    const ax = stickAxis ? stickAxis.x : pressed ? 0.707 : 0;
    const ay = stickAxis ? stickAxis.y : pressed ? -0.707 : 0;
    const isPressed = pressed || ax !== 0 || ay !== 0;
    const travel = stickTravel(W, H);
    const ballD = stickBallDiameter(W, H);
    const bx = round((W - ballD) * 0.5 + ax * travel);
    const by = round((H - ballD) * 0.5 + ay * travel);
    const baseShapes = stickBaseShapes(styleId, vars, W, H, zoom);
    const shaftColor = styleId === 'liquid-glass' ? vars.rim : vars.keyBorder;
    const f = Math.min(zoom, Math.min(W, H) / 152);
    if (isPressed && Math.min(W, H) >= SMALL_PX * 2) {
      baseShapes.push({
        tag: 'line',
        attrs: {
          x1: round(W * 0.5), y1: round(H * 0.5),
          x2: round(bx + ballD * 0.5), y2: round(by + ballD * 0.5),
          stroke: shaftColor, 'stroke-width': round(Math.max(2, 7 * f)), 'stroke-linecap': 'round', 'stroke-opacity': '0.85',
        },
      });
    }
    const ballShapes = buttonShapes(styleId, vars, ballD, ballD, zoom, isPressed, 'circle');
    return {
      x: round(element.x * zoom),
      y: round(element.y * zoom),
      width: round(W),
      height: round(H),
      shapes: baseShapes,
      ball: { x: bx, y: by, shapes: ballShapes },
      label: fit.hidden ? null : { x: round(bx + ballD * 0.5), y: round(by + ballD * 0.5), fontPx: fit.fontPx, fill: isPressed ? vars.textOn : vars.text, text: element.label },
      labelHidden: fit.hidden && fit.reason === 'tooSmall',
    };
  }
  const shape = element.shape === 'circle' ? 'circle' : 'rect';
  return {
    x: round(element.x * zoom),
    y: round(element.y * zoom),
    width: round(W),
    height: round(H),
    shapes: buttonShapes(styleId, vars, W, H, zoom, pressed, shape),
    ball: null,
    label: fit.hidden ? null : { x: round(W / 2), y: round(H / 2), fontPx: fit.fontPx, fill: pressed ? vars.textOn : vars.text, text: element.label },
    labelHidden: fit.hidden && fit.reason === 'tooSmall',
  };
}

/** Rough text width for tests and when no canvas is available (bold sans-serif). */
export function approximateMeasure(text, px) {
  let units = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0);
    if (c >= 0x2e80) units += 1; // CJK, kana, emoji: full width
    else if (c >= 0x41 && c <= 0x5a) units += 0.68; // A-Z
    else units += 0.58;
  }
  return units * px;
}
