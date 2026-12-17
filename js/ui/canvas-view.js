// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// The editing area: draws the layout as SVG at the current zoom (dynamic
// SVG, js/editor/render.js) and turns pointer drags into edits:
//   - drag an element: move the selection (snaps to the grid, stays inside)
//   - drag a handle: resize (16 px minimum, snaps, stays inside)
//   - drag on empty space: select with a rectangle (Shift adds)
// One drag = one undo step (EditorState gestures). Losing the window focus
// ends a drag where it is (requirements 3.2 / T07 for the web).

import { dragLayout, resizeLayout } from '../editor/editor-state.js';
import { describeButton, styleDefs } from '../editor/render.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const HANDLE = 8;
const DRAG_THRESHOLD = 3;
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

export class CanvasView {
  /**
   * @param {object} options
   * @param {SVGSVGElement} options.svg
   * @param {HTMLElement} options.wrap
   * @param {HTMLElement} options.viewport
   * @param {import('../editor/editor-state.js').EditorState} options.state
   * @param {() => boolean} options.canEdit true in the edit state only
   * @param {() => {styleId: string, vars: object, lit: Set<string>, measure: Function}} options.look
   */
  constructor({ svg, wrap, viewport, state, canEdit, look }) {
    this.svg = svg;
    this.wrap = wrap;
    this.viewport = viewport;
    this.state = state;
    this.canEdit = canEdit;
    this.look = look;
    this.drag = null;
    this.marquee = null;
    svg.addEventListener('pointerdown', (ev) => this.onPointerDown(ev));
    svg.addEventListener('pointermove', (ev) => this.onPointerMove(ev));
    svg.addEventListener('pointerup', (ev) => this.onPointerUp(ev));
    svg.addEventListener('pointercancel', () => this.finishDrag());
    svg.addEventListener('lostpointercapture', () => this.finishDrag());
    // Clicking the empty area around the canvas clears the selection.
    viewport.addEventListener('pointerdown', (ev) => {
      const target = ev.target;
      const inBackdrop = target === viewport || (target instanceof Element && target.classList.contains('viewport-center'));
      if (inBackdrop && this.canEdit() && ev.button === 0) {
        viewport.focus({ preventScroll: true });
        if (!ev.shiftKey && !ev.ctrlKey && !ev.metaKey) state.clearSelection();
      }
    });
  }

  // -- drawing ---------------------------------------------------------------

  render() {
    const { doc, zoom, selection } = this.state;
    const { styleId, vars, lit, stickAxisFor, measure } = this.look();
    const W = doc.width * zoom;
    const H = doc.height * zoom;
    this.wrap.style.width = `${W}px`;
    this.wrap.style.height = `${H}px`;
    this.svg.setAttribute('width', String(W));
    this.svg.setAttribute('height', String(H));
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    this.svg.replaceChildren();

    const defs = el('defs', {}, this.svg);
    for (const g of styleDefs(styleId, vars)) {
      const grad = el('linearGradient', { id: g.id, x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2 }, defs);
      for (const [offset, color, opacity] of g.stops) el('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }, grad);
    }

    // Grid (only a view aid; never saved)
    const grid = this.state.grid;
    const step = grid.size * zoom;
    if (grid.enabled && step >= 6 && doc.width / grid.size <= 1024) {
      const pattern = el('pattern', { id: 'ofg-grid', width: step, height: step, patternUnits: 'userSpaceOnUse' }, defs);
      el('path', { d: `M ${step} 0 L 0 0 0 ${step}`, fill: 'none', stroke: 'rgba(128,128,128,0.35)', 'stroke-width': 1 }, pattern);
      el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#ofg-grid)', 'pointer-events': 'none' }, this.svg);
    }

    const layer = el('g', { class: 'elements' }, this.svg);
    for (const e of doc.elements) {
      const stickAxis = e.type === 'stick' && stickAxisFor ? stickAxisFor(e.input) : null;
      const d = describeButton(e, { styleId, vars, zoom, pressed: lit.has(e.input), stickAxis, measure });
      const g = el('g', { class: 'el', 'data-id': e.id, transform: `translate(${d.x} ${d.y})` }, layer);
      // Hit area: at least 6 px so 1 px elements can still be grabbed.
      const hw = Math.max(d.width, 6);
      const hh = Math.max(d.height, 6);
      el('rect', { class: 'hit', x: (d.width - hw) / 2, y: (d.height - hh) / 2, width: hw, height: hh }, g);
      for (const s of d.shapes) el(s.tag, s.attrs, g);
      if (d.ball) {
        const bg = el('g', { transform: `translate(${d.ball.x} ${d.ball.y})` }, g);
        for (const s of d.ball.shapes) el(s.tag, s.attrs, bg);
      }
      if (d.label) {
        const text = el(
          'text',
          { class: 'el-label', x: d.label.x, y: d.label.y, 'font-size': d.label.fontPx, fill: d.label.fill, 'text-anchor': 'middle', 'dominant-baseline': 'central' },
          g,
        );
        text.textContent = d.label.text;
      }
    }

    // Selection boxes and handles on top, so hidden or tiny elements still show.
    const set = new Set(selection);
    const overlay = el('g', { class: 'overlay' }, this.svg);
    const single = selection.length === 1;
    for (const e of doc.elements) {
      if (!set.has(e.id)) continue;
      const x = e.x * zoom;
      const y = e.y * zoom;
      const w = e.width * zoom;
      const h = e.height * zoom;
      el('rect', { class: `sel-box${single ? ' primary' : ''}`, x: x - 1.5, y: y - 1.5, width: w + 3, height: h + 3 }, overlay);
      if (single && this.canEdit()) {
        const points = {
          nw: [x, y], n: [x + w / 2, y], ne: [x + w, y], e: [x + w, y + h / 2],
          se: [x + w, y + h], s: [x + w / 2, y + h], sw: [x, y + h], w: [x, y + h / 2],
        };
        for (const hname of HANDLES) {
          const [hx, hy] = points[hname];
          el('rect', { class: `handle ${hname}`, 'data-handle': hname, x: hx - HANDLE / 2, y: hy - HANDLE / 2, width: HANDLE, height: HANDLE }, overlay);
        }
      }
    }
    if (this.marquee) {
      const m = this.marqueeRect();
      el('rect', { class: 'marquee', x: m.x * zoom, y: m.y * zoom, width: m.w * zoom, height: m.h * zoom }, overlay);
    }
  }

  // -- pointer -----------------------------------------------------------------

  logicalPoint(ev) {
    const r = this.svg.getBoundingClientRect();
    const z = this.state.zoom;
    return { x: (ev.clientX - r.left) / z, y: (ev.clientY - r.top) / z };
  }

  onPointerDown(ev) {
    if (!this.canEdit() || ev.button !== 0 || this.drag) return;
    ev.preventDefault();
    this.viewport.focus({ preventScroll: true });
    const additive = ev.shiftKey || ev.ctrlKey || ev.metaKey;
    const handle = ev.target.closest?.('[data-handle]');
    const group = ev.target.closest?.('[data-id]');
    const start = { x: ev.clientX, y: ev.clientY };
    if (handle && this.state.selection.length === 1) {
      this.drag = { kind: 'resize', handle: handle.dataset.handle, id: this.state.selection[0], start, moved: false };
    } else if (group) {
      const id = group.dataset.id;
      const wasSelected = this.state.selection.includes(id);
      if (additive) {
        this.state.toggleSelection(id);
        if (!this.state.selection.includes(id)) return;
      } else if (!wasSelected) {
        this.state.setSelection([id]);
      }
      this.drag = { kind: 'move', id, start, moved: false, collapseTo: wasSelected && !additive ? id : null };
    } else {
      const p = this.logicalPoint(ev);
      this.marquee = { from: p, to: p, additive, base: additive ? [...this.state.selection] : [] };
      this.drag = { kind: 'marquee', start, moved: false };
    }
    try {
      this.svg.setPointerCapture(ev.pointerId);
    } catch {
      // capture is only a convenience
    }
  }

  onPointerMove(ev) {
    const d = this.drag;
    if (!d) return;
    const z = this.state.zoom;
    const dxPx = ev.clientX - d.start.x;
    const dyPx = ev.clientY - d.start.y;
    if (!d.moved) {
      if (Math.hypot(dxPx, dyPx) < DRAG_THRESHOLD) return;
      d.moved = true;
      if (d.kind !== 'marquee') this.state.beginGesture();
    }
    const grid = this.state.gridStep();
    if (d.kind === 'move') {
      const base = this.state.gesture.base;
      this.state.updateGesture(dragLayout(base, this.state.selection, d.id, dxPx / z, dyPx / z, grid));
    } else if (d.kind === 'resize') {
      const base = this.state.gesture.base;
      this.state.updateGesture(resizeLayout(base, d.id, d.handle, dxPx / z, dyPx / z, grid));
    } else if (d.kind === 'marquee') {
      this.marquee.to = this.logicalPoint(ev);
      this.applyMarquee();
    }
  }

  onPointerUp(ev) {
    const d = this.drag;
    if (!d) return;
    if (d.kind === 'move' && !d.moved && d.collapseTo && this.state.selection.length > 1) {
      this.state.setSelection([d.collapseTo]);
    }
    if (d.kind === 'marquee' && !d.moved && !this.marquee.additive) this.state.clearSelection();
    this.finishDrag();
    try {
      this.svg.releasePointerCapture(ev.pointerId);
    } catch {
      // already released
    }
  }

  /** End the current drag at its last position (also on focus loss). */
  finishDrag() {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (d.kind === 'marquee') {
      this.marquee = null;
      this.state.emit('view');
      return;
    }
    if (d.moved) this.state.endGesture();
  }

  marqueeRect() {
    const { from, to } = this.marquee;
    return { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), w: Math.abs(to.x - from.x), h: Math.abs(to.y - from.y) };
  }

  applyMarquee() {
    const m = this.marqueeRect();
    const hits = this.state.doc.elements
      .filter((e) => e.x < m.x + m.w && m.x < e.x + e.width && e.y < m.y + m.h && m.y < e.y + e.height)
      .map((e) => e.id);
    this.state.setSelection([...this.marquee.base, ...hits]);
    this.state.emit('view');
  }
}
