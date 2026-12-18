// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Overlay for Gamer custom layout editor: connects the page (index.html) to
// the DOM-free modules in js/editor/ and js/format/.
//   - EditorState          layout, selection, undo / redo, grid, zoom
//   - InputModeController  edit / assign / press test / text states
//   - CanvasView           SVG drawing and pointer gestures
// Nothing is sent anywhere: files are read with arrayBuffer() and exported
// as a download; the draft stays in this browser's localStorage.

import inputsData from './data/inputs.js';
import templatesData from './data/templates.js';
import themes from './data/themes.js';
import { createDraftStore } from './editor/draft.js';
import {
  DEFAULT_CANVAS,
  DEFAULT_NAME,
  EditorState,
  defaultLabelFor,
  newLayout,
  parseIntegerText,
} from './editor/editor-state.js';
import { exportBytes, exportFileName, readLayoutFile } from './editor/file-io.js';
import { InputModeController, MODES } from './editor/input-modes.js';
import { arcadeStickAxis, pressedPadIndexes } from './editor/keymap.js';
import {
  LABEL_FONT_FAMILY,
  LABEL_FONT_WEIGHT,
  autoLabelSize,
  colorVars,
  describeButton,
  labelHiddenAt100,
  resolveColorId,
  styleDefs,
} from './editor/render.js';
import { EDITOR_VERSION, PLUGIN_SUPPORT, SUPPORTED_FORMAT_VERSION, requiredPlugin } from './editor/version.js';
import { LIMITS, codePointLength, parseLayout } from './format/layout-format.js';
import { LANGUAGES, detectLanguage, fileContext, formatError, inputMarker, layoutContext, t } from './i18n.js';
import { CanvasView } from './ui/canvas-view.js';

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
const INPUTS = new Map(inputsData.inputs.map((i) => [i.id, i]));
const PREF_KEY = 'ofg-custom-layout-editor.prefs.v1';

// Curated quick-add chips per device so users can place common keys in one click.
const QUICK_KEYS = {
  keyboardMouse: [
    { id: 'key.W', label: 'W' },
    { id: 'key.A', label: 'A' },
    { id: 'key.S', label: 'S' },
    { id: 'key.D', label: 'D' },
    { id: 'key.Q', label: 'Q' },
    { id: 'key.E', label: 'E' },
    { id: 'key.R', label: 'R' },
    { id: 'key.F', label: 'F' },
    { id: 'key.Tab', label: 'Tab' },
    { id: 'key.LShift', label: 'Shift', wide: true },
    { id: 'key.LCtrl', label: 'Ctrl' },
    { id: 'key.Space', label: 'Space', wide: true },
    { id: 'mouse.left', label: 'L' },
    { id: 'mouse.right', label: 'R' },
    { id: 'mouse.middle', label: 'M' },
    { id: 'mouse.wheel_up', label: 'W↑' },
    { id: 'mouse.wheel_down', label: 'W↓' },
  ],
  gamepad: [
    { id: 'pad.arcade_stick', label: 'STICK', wide: true },
    { id: 'pad.south', label: 'A' },
    { id: 'pad.east', label: 'B' },
    { id: 'pad.west', label: 'X' },
    { id: 'pad.north', label: 'Y' },
    { id: 'pad.dpad_up', label: '↑' },
    { id: 'pad.dpad_down', label: '↓' },
    { id: 'pad.dpad_left', label: '←' },
    { id: 'pad.dpad_right', label: '→' },
    { id: 'pad.lb', label: 'LB' },
    { id: 'pad.rb', label: 'RB' },
    { id: 'pad.lt', label: 'LT' },
    { id: 'pad.rt', label: 'RT' },
    { id: 'pad.l3', label: 'L3' },
    { id: 'pad.r3', label: 'R3' },
    { id: 'pad.start', label: 'START', wide: true },
    { id: 'pad.back', label: 'BACK', wide: true },
  ],
};

function svgEl(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

// ---------------------------------------------------------------------------
// Preferences (language and keyboard layout only; optional)
// ---------------------------------------------------------------------------

function loadPrefs() {
  try {
    const p = JSON.parse(window.localStorage.getItem(PREF_KEY) ?? '{}');
    return p && typeof p === 'object' ? p : {};
  } catch {
    return {};
  }
}

function savePrefs() {
  try {
    window.localStorage.setItem(PREF_KEY, JSON.stringify({ lang: app.lang, keyboardLayout: app.state.keyboardLayout }));
  } catch {
    // preferences are optional
  }
}

// ---------------------------------------------------------------------------
// Application state
// ---------------------------------------------------------------------------

const prefs = loadPrefs();
const app = {
  lang: LANGUAGES.includes(prefs.lang) ? prefs.lang : detectLanguage(navigator.languages ?? [navigator.language]),
  state: new EditorState(newLayout('keyboardMouse')),
  modes: null,
  styleId: themes.defaultStyle,
  colorId: themes.defaultColor,
  // Look (style|color) of the last file opened or exported: the look is
  // written into the file (format 2), so changing it is an unsaved change.
  savedLook: `${themes.defaultStyle}|${themes.defaultColor}`,
  background: 'checker',
  activeTab: 'look', // 'element' | 'look'
  prevSelCount: 0,
  startVisible: true,
  startDraft: null,
  assignPurpose: 'reassign', // 'reassign' | 'add'
  addSearchQuery: '',
  pickerGroup: 'all',
  pickerQuery: '',
  pickerAddedTotal: 0,
  pickerAddedMap: new Map(),
  drafts: createDraftStore(() => window.localStorage),
  draftDecided: false,
  draftTimer: null,
  lastDraftSave: null,
  exportedOnce: false,
  message: null, // { key, params, error } or { text, error }
  listActive: null,
  listAnchor: null,
  formId: null,
  renderQueued: false,
  padLoop: null,
  selectCache: {},
};
app.state.keyboardLayout = ['us', 'jis'].includes(prefs.keyboardLayout) ? prefs.keyboardLayout : app.lang === 'ja' ? 'jis' : 'us';
app.modes = new InputModeController({ onChange: () => onModesChanged() });
app.modes.setKeyboardLayout(app.state.keyboardLayout);

const tr = (key, params) => t(app.lang, key, params);

// Label width measurement with the label font (canvas 2D, no DOM insertion).
const measureCtx = document.createElement('canvas').getContext('2d');
const measureCache = new Map();
function measure(text, px) {
  let w = measureCache.get(text);
  if (w === undefined) {
    measureCtx.font = `${LABEL_FONT_WEIGHT} 100px ${LABEL_FONT_FAMILY}`;
    w = measureCtx.measureText(text).width;
    measureCache.set(text, w);
  }
  return (w * px) / 100;
}

const view = new CanvasView({
  svg: $('canvas'),
  wrap: $('canvas-wrap'),
  viewport: $('viewport'),
  state: app.state,
  canEdit: () => app.modes.mode === MODES.EDIT || app.modes.mode === MODES.TEXT,
  look: () => ({
    styleId: app.styleId,
    vars: colorVars(themes, app.styleId, app.colorId),
    lit: app.modes.litInputs(),
    stickAxisFor: (id) => app.modes.stickAxisFor(id),
    measure,
  }),
});

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

/** The look chosen on the screen, written into exported files. */
function currentLook() {
  return { style: app.styleId, color: app.colorId };
}

/** Unsaved: the layout changed, or the look changed for a layout that can be exported. */
function isDirty() {
  if (app.state.dirty) return true;
  return app.state.doc.elements.length > 0 && `${app.styleId}|${app.colorId}` !== app.savedLook;
}

function say(key, params = {}, error = false) {
  app.message = { key, params, error };
  renderStatus();
}

function sayText(text, error = false) {
  app.message = { text, error };
  renderStatus();
}

function sayError(error, tail = 'edit') {
  sayText(formatError(error, app.lang, layoutContext(app.state.doc), tail), true);
}

function renderStatus() {
  const m = app.message;
  const status = $('status');
  status.textContent = !m ? '' : m.text ?? tr(m.key, m.params);
  status.classList.toggle('error', Boolean(m?.error));
}

function showErrorDialog(titleKey, text) {
  $('dlg-error-title').textContent = tr(titleKey);
  $('dlg-error-text').textContent = text;
  openDialog($('dlg-error'));
}

// ---------------------------------------------------------------------------
// Visual builders (Template thumbnails, Color swatches, Quick keys)
// ---------------------------------------------------------------------------

let thumbUid = 0;

/** Build a real miniature SVG preview of a template layout using describeButton. */
function buildTemplateThumbnail(layout) {
  const styleId = themes.defaultStyle;
  const vars = colorVars(themes, styleId, themes.defaultColor);
  const svg = svgEl('svg', { viewBox: `0 0 ${layout.width} ${layout.height}`, 'aria-hidden': 'true' });
  const uid = `tpl-${(thumbUid += 1)}`;
  const defs = svgEl('defs', {}, svg);
  for (const g of styleDefs(styleId, vars)) {
    const grad = svgEl('linearGradient', { id: `${uid}-${g.id}`, x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2 }, defs);
    for (const [offset, color, opacity] of g.stops) svgEl('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }, grad);
  }
  // Highlight one signature key (or tilt the arcade stick) so the thumbnail feels alive.
  const hasStick = layout.elements.some((e) => e.type === 'stick');
  const litInput = hasStick ? 'pad.arcade_stick' : layout.device === 'gamepad' ? 'pad.south' : 'key.W';
  for (const e of layout.elements) {
    const lit = e.input === litInput || (layout.elements.length <= 5 && e.input === 'key.Space');
    const stickAxis = e.type === 'stick' && lit ? { x: 0.72, y: -0.68 } : null;
    const d = describeButton(e, { styleId, vars, zoom: 1, pressed: lit, stickAxis, measure });
    const g = svgEl('g', { transform: `translate(${d.x} ${d.y})` }, svg);
    for (const s of d.shapes) svgEl(s.tag, s.attrs, g);
    if (d.ball) {
      const bg = svgEl('g', { transform: `translate(${d.ball.x} ${d.ball.y})` }, g);
      for (const s of d.ball.shapes) svgEl(s.tag, s.attrs, bg);
    }
    if (d.label) {
      const text = svgEl(
        'text',
        { class: 'el-label', x: d.label.x, y: d.label.y, 'font-size': d.label.fontPx, fill: d.label.fill, 'text-anchor': 'middle', 'dominant-baseline': 'central' },
        g,
      );
      text.textContent = d.label.text;
    }
  }
  return svg;
}

function buildTemplateCard(tpl, onPick) {
  const parsed = parseLayout(new TextEncoder().encode(tpl.text));
  if (!parsed.ok) return null;
  const layout = parsed.layout;
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'template-card';
  card.dataset.template = tpl.id;
  const thumb = document.createElement('div');
  thumb.className = 'template-thumb';
  thumb.appendChild(buildTemplateThumbnail(layout));
  const meta = document.createElement('div');
  meta.className = 'template-meta';
  const title = document.createElement('span');
  title.className = 'template-title';
  title.textContent = tpl.name[app.lang];
  const sub = document.createElement('span');
  sub.className = 'template-sub';
  sub.textContent = tr('dlg.template.item', { device: tr(`device.short.${layout.device}`), n: layout.elements.length, w: layout.width, h: layout.height });
  meta.append(title, sub);
  card.append(thumb, meta);
  card.addEventListener('click', () => onPick(tpl, layout));
  return card;
}

/** Build a tiny two-tone SVG keycap swatch for a colour theme (100% CSP safe). */
function buildColorSwatchSvg(styleId, vars) {
  const svg = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  if (styleId === 'liquid-glass') {
    svgEl('rect', { x: 0, y: 0, width: 24, height: 24, rx: 4, fill: '#1f242e' }, svg);
    svgEl('rect', { x: 1, y: 1, width: 22, height: 22, rx: 4, fill: vars.keyTint, 'fill-opacity': Math.max(Number(vars.keyTintOpacity || 0.35), 0.45), stroke: vars.rim, 'stroke-width': 1.5 }, svg);
    svgEl('circle', { cx: 12, cy: 12, r: 5.5, fill: vars.press, 'fill-opacity': vars.pressOpacity || '0.9' }, svg);
  } else {
    svgEl('rect', { x: 1, y: 1, width: 22, height: 22, rx: 4, fill: vars.key, stroke: vars.keyBorder, 'stroke-width': 1.5 }, svg);
    svgEl('polygon', { points: '23,1 23,23 1,23', fill: vars.accent, 'fill-opacity': '0.92' }, svg);
    svgEl('rect', { x: 1, y: 1, width: 22, height: 22, rx: 4, fill: 'none', stroke: vars.keyBorder, 'stroke-width': 1.5 }, svg);
  }
  return svg;
}

function renderQuickKeys() {
  const device = app.state.doc.device;
  const key = `${device}|${app.lang}`;
  const container = $('quick-keys');
  if (app.selectCache.quickKeys !== key) {
    app.selectCache.quickKeys = key;
    container.replaceChildren();
    for (const item of QUICK_KEYS[device] ?? []) {
      const info = INPUTS.get(item.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = item.wide ? 'key-chip wide' : 'key-chip';
      btn.textContent = item.label;
      btn.dataset.quickInput = item.id;
      btn.title = info ? info.name[app.lang] : item.label;
      btn.addEventListener('click', () => quickAddInput(item.id));
      container.appendChild(btn);
    }
  }
  const disabled = !editable() || app.state.doc.elements.length >= LIMITS.elementsMax;
  for (const btn of container.querySelectorAll('.key-chip')) btn.disabled = disabled;
}

function quickAddInput(inputId) {
  if (!editable()) return false;
  if (app.startVisible) dismissStart();
  const r = app.state.addElement(inputId);
  if (runResult(r, 'msg.added', { id: r.id })) {
    app.listActive = r.id;
    return true;
  }
  return false;
}

/** Match inputs of the current device against a search string (Japanese/English/label/ID). */
function filterDeviceInputs(device, query, group = 'all') {
  const norm = query.trim().toLowerCase();
  const kb = app.state.keyboardLayout;
  const out = [];
  for (const input of inputsData.inputs) {
    if (input.device !== device) continue;
    if (group !== 'all' && input.group !== group) continue;
    if (norm) {
      const cap = defaultLabelFor(input.id, kb);
      const hay = `${input.id} ${input.name.ja} ${input.name.en} ${cap}`.toLowerCase();
      if (!hay.includes(norm)) continue;
    }
    out.push(input);
  }
  return out;
}

/** Render instant one-click search results directly below the left search input. */
function renderInlineSearchResults() {
  const box = $('add-search-results');
  const clearBtn = $('btn-search-clear');
  const q = app.addSearchQuery.trim();
  clearBtn.hidden = q === '';
  if (!q) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  const matches = filterDeviceInputs(app.state.doc.device, q).slice(0, 12);
  box.hidden = false;
  box.replaceChildren();
  if (matches.length === 0) {
    const p = document.createElement('p');
    p.className = 'search-empty';
    p.textContent = tr('quickAdd.noMatch');
    box.appendChild(p);
    return;
  }
  const disabled = !editable() || app.state.doc.elements.length >= LIMITS.elementsMax;
  for (const input of matches) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'search-result-item';
    btn.disabled = disabled;
    btn.dataset.addInputId = input.id;
    const cap = document.createElement('span');
    cap.className = 'search-result-cap';
    cap.textContent = defaultLabelFor(input.id, app.state.keyboardLayout) || input.name[app.lang];
    const name = document.createElement('span');
    name.className = 'search-result-name';
    name.textContent = input.minPlugin
      ? `${input.name[app.lang]} ${tr('sel.minPlugin', { v: input.minPlugin })}`
      : input.name[app.lang];
    const plus = document.createElement('span');
    plus.className = 'search-result-plus';
    plus.setAttribute('aria-hidden', 'true');
    plus.textContent = '+';
    btn.append(cap, name, plus);
    btn.addEventListener('click', () => quickAddInput(input.id));
    box.appendChild(btn);
  }
}

/** Visual keycap picker modal: browse all keys/buttons and click to add immediately. */
function openKeyPicker() {
  app.pickerGroup = 'all';
  app.pickerQuery = '';
  app.pickerAddedTotal = 0;
  app.pickerAddedMap = new Map();
  $('picker-search').value = '';
  renderKeyPicker();
  openDialog($('dlg-picker'));
  $('picker-search').focus();
}

function renderKeyPicker() {
  const device = app.state.doc.device;
  const pad = device === 'gamepad';
  $('dlg-picker-title').textContent = tr(pad ? 'picker.titlePad' : 'picker.title');
  $('picker-search').placeholder = tr(pad ? 'quickAdd.searchPad' : 'quickAdd.search');

  const deviceInputs = inputsData.inputs.filter((i) => i.device === device);
  const groupIds = [...new Set(deviceInputs.map((i) => i.group))];

  const tabsWrap = $('picker-groups');
  tabsWrap.replaceChildren();
  const addTab = (id, label) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.role = 'tab';
    b.className = 'picker-group-tab';
    b.setAttribute('aria-selected', String(app.pickerGroup === id));
    b.textContent = label;
    b.addEventListener('click', () => {
      app.pickerGroup = id;
      renderKeyPicker();
    });
    tabsWrap.appendChild(b);
  };
  addTab('all', tr('picker.allGroups'));
  for (const g of groupIds) addTab(g, tr(`group.${g}`));

  const matches = filterDeviceInputs(device, app.pickerQuery, app.pickerGroup);
  const body = $('picker-body');
  body.replaceChildren();
  if (matches.length === 0) {
    const p = document.createElement('p');
    p.className = 'search-empty';
    p.textContent = tr('quickAdd.noMatch');
    body.appendChild(p);
  } else {
    const byGroup = new Map();
    for (const input of matches) {
      if (!byGroup.has(input.group)) byGroup.set(input.group, []);
      byGroup.get(input.group).push(input);
    }
    const atLimit = app.state.doc.elements.length >= LIMITS.elementsMax;
    for (const [g, items] of byGroup) {
      const sec = document.createElement('section');
      const h = document.createElement('h3');
      h.className = 'picker-section-title';
      h.textContent = tr(`group.${g}`);
      const grid = document.createElement('div');
      grid.className = 'picker-key-grid';
      for (const input of items) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'picker-key-card';
        card.disabled = atLimit;
        card.dataset.pickerInput = input.id;
        const cap = document.createElement('span');
        cap.className = 'picker-key-cap';
        const capText = defaultLabelFor(input.id, app.state.keyboardLayout);
        const displayName = input.name[app.lang];
        cap.textContent = capText || displayName;
        card.appendChild(cap);
        const minPlugin = input.minPlugin ? tr('sel.minPlugin', { v: input.minPlugin }) : '';
        const showName = capText && capText.toLowerCase() !== displayName.toLowerCase();
        if (showName || minPlugin) {
          const name = document.createElement('span');
          name.className = 'picker-key-name';
          name.textContent = [showName ? displayName : '', minPlugin].filter(Boolean).join(' ');
          card.appendChild(name);
        }
        const count = app.pickerAddedMap.get(input.id) ?? 0;
        if (count > 0) {
          const badge = document.createElement('span');
          badge.className = 'picker-key-badge';
          badge.textContent = `+${count}`;
          card.appendChild(badge);
        }
        card.addEventListener('click', () => {
          if (quickAddInput(input.id)) {
            app.pickerAddedTotal += 1;
            app.pickerAddedMap.set(input.id, (app.pickerAddedMap.get(input.id) ?? 0) + 1);
            renderKeyPicker();
          }
        });
        grid.appendChild(card);
      }
      sec.append(h, grid);
      body.appendChild(sec);
    }
  }
  $('picker-added-status').textContent = app.pickerAddedTotal > 0 ? tr('picker.addedCount', { n: app.pickerAddedTotal }) : '';
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function requestRender() {
  if (app.renderQueued) return;
  app.renderQueued = true;
  requestAnimationFrame(() => {
    app.renderQueued = false;
    render();
  });
}

function applyStaticTexts() {
  document.documentElement.lang = app.lang;
  document.title = tr('app.title');
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = tr(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-title]')) {
    const text = tr(node.dataset.i18nTitle);
    node.title = text;
    if (!node.hasAttribute('data-i18n-aria') && !node.textContent.trim()) node.setAttribute('aria-label', text);
  }
  for (const node of document.querySelectorAll('[data-i18n-aria]')) node.setAttribute('aria-label', tr(node.dataset.i18nAria));
  $('add-search').placeholder = tr('quickAdd.search');
  $('lang-select').value = app.lang;
  const plugin = tr(PLUGIN_SUPPORT.released ? 'version.pluginReleased' : 'version.pluginPlanned', { v: PLUGIN_SUPPORT.minVersion });
  const versions = [tr('version.editor', { v: EDITOR_VERSION }), tr('version.format', { v: SUPPORTED_FORMAT_VERSION }), tr('version.plugin', { p: plugin })].join(' · ');
  $('version-info').textContent = `v${EDITOR_VERSION} · F${SUPPORTED_FORMAT_VERSION}`;
  $('version-info').title = versions;
  $('help-versions').textContent = versions;
  updateObsRequires();
  app.selectCache = {};
  if (app.startVisible) renderStartOverlay();
}

/** "OBS で読み込む手順": the plugin version this layout needs (newest minPlugin of its inputs). */
function updateObsRequires() {
  const need = requiredPlugin(app.state?.doc?.elements, INPUTS);
  const plugin = tr(need.released ? 'version.pluginReleased' : 'version.pluginPlanned', { v: need.version });
  $('obs-requires').textContent = tr('dlg.obs.requires', { plugin, old: need.old });
}

function inputOptionText(input) {
  return `${input.name[app.lang]} — ${input.id}${inputMarker(app.lang, input)}`;
}

/** Fill a <select> with the inputs of a device, grouped (optionally filtered by search query). */
function fillInputSelect(select, device, query = '') {
  const norm = query.trim().toLowerCase();
  const key = `${device}|${app.lang}|${norm}`;
  if (app.selectCache[select.id] === key) return;
  app.selectCache[select.id] = key;
  const value = select.value;
  select.replaceChildren();
  const groups = new Map();
  let matched = 0;
  for (const input of inputsData.inputs.filter((i) => i.device === device)) {
    if (norm) {
      const hay = `${input.id} ${input.name.ja} ${input.name.en} ${input.defaultLabel ?? ''}`.toLowerCase();
      if (!hay.includes(norm)) continue;
    }
    if (!groups.has(input.group)) {
      const og = document.createElement('optgroup');
      og.label = tr(`group.${input.group}`);
      groups.set(input.group, og);
      select.appendChild(og);
    }
    const opt = document.createElement('option');
    opt.value = input.id;
    opt.textContent = inputOptionText(input);
    groups.get(input.group).appendChild(opt);
    matched += 1;
  }
  if (matched === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.disabled = true;
    opt.selected = true;
    opt.textContent = tr('quickAdd.noMatch');
    select.appendChild(opt);
  } else if ([...select.options].some((o) => o.value === value)) {
    select.value = value;
  }
}

function renderPreviewControls() {
  const styleKey = `${app.lang}|${app.styleId}`;
  const styleSeg = $('style-segmented');
  if (app.selectCache.styleSeg !== styleKey) {
    app.selectCache.styleSeg = styleKey;
    styleSeg.replaceChildren(
      ...themes.styles.map((s) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'seg-btn';
        b.dataset.styleId = s.id;
        b.setAttribute('aria-pressed', String(s.id === app.styleId));
        b.textContent = s.name[app.lang];
        b.addEventListener('click', () => {
          app.styleId = s.id;
          app.colorId = resolveColorId(themes, app.styleId, app.colorId);
          requestRender();
        });
        return b;
      }),
    );
  }

  const style = themes.styles.find((s) => s.id === app.styleId);
  const swatchKey = `${app.lang}|${app.styleId}`;
  const swatchWrap = $('color-swatches');
  const colorSel = $('color-select');
  if (app.selectCache.swatches !== swatchKey) {
    app.selectCache.swatches = swatchKey;
    swatchWrap.replaceChildren(
      ...style.colors.map((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch-btn';
        b.dataset.colorId = c.id;
        b.title = c.name[app.lang];
        b.setAttribute('aria-label', c.name[app.lang]);
        b.appendChild(buildColorSwatchSvg(app.styleId, c.vars));
        b.addEventListener('click', () => {
          app.colorId = resolveColorId(themes, app.styleId, c.id);
          requestRender();
        });
        return b;
      }),
    );
    colorSel.replaceChildren(
      ...style.colors.map((c) => {
        const o = document.createElement('option');
        o.value = c.id;
        o.textContent = c.name[app.lang];
        return o;
      }),
    );
  }
  for (const b of swatchWrap.querySelectorAll('.swatch-btn')) {
    b.setAttribute('aria-pressed', String(b.dataset.colorId === app.colorId));
  }
  colorSel.value = app.colorId;
  const activeColor = style.colors.find((c) => c.id === app.colorId);
  $('color-current-name').textContent = activeColor ? activeColor.name[app.lang] : '';

  // Keyboard layout segmented control (hidden for gamepad layouts)
  const isKm = app.state.doc.device === 'keyboardMouse';
  $('kb-layout-field').hidden = !isKm;
  const kbKey = `${app.lang}|${app.state.keyboardLayout}`;
  const kbSeg = $('kb-segmented');
  if (app.selectCache.kbSeg !== kbKey) {
    app.selectCache.kbSeg = kbKey;
    kbSeg.replaceChildren(
      ...inputsData.keyboardLayouts.map((l) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'seg-btn';
        b.dataset.kb = l.id;
        b.setAttribute('aria-pressed', String(l.id === app.state.keyboardLayout));
        b.textContent = l.id.toUpperCase();
        b.title = l.name[app.lang];
        b.addEventListener('click', () => {
          app.state.setKeyboardLayout(l.id);
          app.modes.setKeyboardLayout(l.id);
          savePrefs();
          requestRender();
        });
        return b;
      }),
    );
  }
}

function setActiveTab(tab) {
  app.activeTab = tab;
  const isEl = tab === 'element';
  $('tab-btn-element').setAttribute('aria-selected', String(isEl));
  $('tab-btn-look').setAttribute('aria-selected', String(!isEl));
  $('tab-panel-element').hidden = !isEl;
  $('tab-panel-look').hidden = isEl;
}

/** Set a field value unless the user is typing in it. */
function setField(id, value) {
  const node = $(id);
  if (!node || document.activeElement === node) return;
  node.value = value;
  node.classList.remove('invalid');
}

function hiddenLabel(e) {
  return labelHiddenAt100(e, measure);
}

function render() {
  const { state, modes } = app;
  const { doc } = state;
  const mode = modes.mode;
  const busy = mode === MODES.ASSIGN || mode === MODES.PRESS_TEST;
  document.body.dataset.mode = mode;
  document.body.dataset.start = String(app.startVisible);

  // Auto-switch right inspector tab when selection transitions between 0 and >=1
  const selCount = state.selection.length;
  if (selCount > 0 && app.prevSelCount === 0) setActiveTab('element');
  else if (selCount === 0 && app.prevSelCount > 0) setActiveTab('look');
  app.prevSelCount = selCount;

  // Header
  setField('doc-name-input', doc.name);
  $('header-device-badge').textContent = tr(`device.short.${doc.device}`);
  $('header-device-badge').title = tr(`device.${doc.device}`);
  const badge = $('dirty-badge');
  const dirty = isDirty();
  badge.textContent = tr(dirty ? 'status.unsaved' : 'status.saved');
  badge.title = dirty ? tr('status.unsavedHint') : '';
  badge.classList.toggle('dirty', dirty);

  // Export button: disabled while canvas is empty so the primary accent only lights up when exportable
  const exportBtn = $('btn-export');
  const emptyDoc = doc.elements.length === 0;
  exportBtn.disabled = emptyDoc;
  exportBtn.title = tr(emptyDoc ? 'field.exportDisabledTip' : 'tip.export');

  // Floating top bar: mode switch & context actions
  const pt = mode === MODES.PRESS_TEST;
  $('btn-mode-edit').setAttribute('aria-pressed', String(!pt));
  $('btn-press-test').setAttribute('aria-pressed', String(pt));
  $('context-actions').hidden = selCount === 0 || busy;
  $('arrange-group').hidden = selCount < 2;

  for (const b of document.querySelectorAll('.edit-action')) {
    let enabled = !busy;
    if (b.classList.contains('needs-selection')) enabled &&= selCount > 0;
    if (b.classList.contains('needs-two')) enabled &&= selCount >= 2;
    if (b.classList.contains('needs-three')) enabled &&= selCount >= 3;
    b.disabled = !enabled;
  }
  $('btn-undo').disabled = busy || !state.canUndo();
  $('btn-redo').disabled = busy || !state.canRedo();
  const atLimit = doc.elements.length >= LIMITS.elementsMax;
  const isPad = doc.device === 'gamepad';
  $('btn-press-add').disabled = busy || atLimit;
  $('btn-press-add-text').textContent = tr(isPad ? 'btn.pressAddPad' : 'btn.pressAdd');
  $('btn-press-add').title = tr(isPad ? 'tip.pressAddPad' : 'tip.pressAdd');
  $('btn-open-picker').disabled = busy || atLimit;
  $('btn-open-picker-text').textContent = tr(isPad ? 'quickAdd.allPad' : 'quickAdd.all');
  $('add-search').placeholder = tr(isPad ? 'quickAdd.searchPad' : 'quickAdd.search');

  // Bottom floating bar
  $('btn-zoom-reset').textContent = `${Math.round(state.zoom * 100)}%`;
  $('btn-zoom-out').disabled = state.zoom <= 0.25;
  $('btn-zoom-in').disabled = state.zoom >= 4;
  $('grid-enabled').checked = state.grid.enabled;
  $('grid-size').value = String(state.grid.size);
  $('grid-size').disabled = !state.grid.enabled;
  for (const b of document.querySelectorAll('.bg-swatch')) {
    b.setAttribute('aria-pressed', String(b.dataset.bg === app.background));
  }
  $('btn-canvas-dim').textContent = `${doc.width} × ${doc.height}`;

  // Left panel
  renderQuickKeys();
  renderInlineSearchResults();
  $('element-count').textContent = tr('elements.count', { n: doc.elements.length });
  renderElementList();

  // Right panel (Inspector)
  const tabCount = $('tab-sel-count');
  tabCount.hidden = selCount === 0;
  tabCount.textContent = String(selCount);
  setField('layout-name', doc.name);
  $('layout-device').textContent = tr(`device.${doc.device}`);
  setField('canvas-width', String(doc.width));
  setField('canvas-height', String(doc.height));
  renderSelectionPanel();
  renderPreviewControls();

  // Stage & empty guide
  const bg = $('canvas-bg');
  bg.className = `canvas-bg bg-${app.background}`;
  $('canvas-empty-guide').hidden = app.startVisible || !emptyDoc;

  // Mode banner
  const banner = $('mode-banner');
  banner.hidden = !busy;
  if (busy) {
    const pad = doc.device === 'gamepad';
    if (mode === MODES.ASSIGN) {
      const adding = app.assignPurpose === 'add';
      $('mode-banner-text').textContent = tr(
        adding ? (pad ? 'addAssign.bannerPad' : 'addAssign.bannerKm') : pad ? 'assign.bannerPad' : 'assign.bannerKm',
      );
      $('mode-banner-note').textContent = tr(adding ? 'addAssign.bannerNote' : 'assign.bannerNote');
      $('assign-zone').hidden = pad;
      $('btn-mode-cancel').textContent = tr('btn.cancel');
    } else {
      $('mode-banner-text').textContent = tr(pad ? 'pressTest.bannerPad' : 'pressTest.bannerKm');
      $('mode-banner-note').textContent = '';
      $('assign-zone').hidden = true;
      $('btn-mode-cancel').textContent = tr('btn.pressTestStop');
    }
  }

  // Footer
  renderStatus();
  renderDraftStatus();

  view.render();
}

function renderElementList() {
  const { doc, selection } = app.state;
  const list = $('element-list');
  const set = new Set(selection);
  if (!doc.elements.some((e) => e.id === app.listActive)) app.listActive = selection[selection.length - 1] ?? null;
  list.replaceChildren();
  doc.elements.forEach((e, i) => {
    const item = document.createElement('div');
    item.className = 'element-item';
    item.id = `opt-${i}`;
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', String(set.has(e.id)));
    item.dataset.id = e.id;
    if (e.id === app.listActive) item.classList.add('active');

    const cap = document.createElement('span');
    cap.className = e.type === 'stick' || e.shape === 'circle' ? 'key-cap-mini is-circle' : 'key-cap-mini';
    cap.textContent = e.type === 'stick' ? (e.label || '●') : e.label || '—';

    const meta = document.createElement('span');
    meta.className = 'el-meta';
    const title = document.createElement('span');
    title.className = 'el-title';
    const info = INPUTS.get(e.input);
    title.textContent = info ? info.name[app.lang] : e.input;
    const sub = document.createElement('span');
    sub.className = 'el-sub';
    sub.textContent = `${e.x}, ${e.y} · ${e.width}×${e.height}`;
    meta.append(title, sub);

    const right = document.createElement('span');
    const warns = [];
    if (hiddenLabel(e)) warns.push(tr('warn.labelHiddenShort'));
    if (e.width < 16 || e.height < 16) warns.push(tr('warn.smallShort'));
    if (warns.length) {
      right.className = 'el-warn-dot';
      right.title = warns.join(' / ');
    } else {
      right.className = 'el-num';
      right.textContent = `#${i + 1}`;
    }

    item.append(cap, meta, right);
    list.appendChild(item);
  });
  const activeIndex = doc.elements.findIndex((e) => e.id === app.listActive);
  if (activeIndex >= 0) {
    list.setAttribute('aria-activedescendant', `opt-${activeIndex}`);
    $(`opt-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  } else {
    list.removeAttribute('aria-activedescendant');
  }
  $('element-empty').hidden = doc.elements.length > 0;
  list.hidden = doc.elements.length === 0;
}

function renderSelectionPanel() {
  const { state } = app;
  const sel = state.selectedElements();
  const one = sel.length === 1 ? sel[0] : null;
  $('sel-none').hidden = sel.length !== 0;
  $('sel-multi-panel').hidden = sel.length < 2;
  if (sel.length >= 2) $('sel-multi').textContent = tr('sel.multiShort', { n: sel.length });
  $('sel-form').hidden = !one;
  const canSample = app.modes.mode === MODES.EDIT || app.modes.mode === MODES.TEXT;
  $('btn-sample').disabled = !canSample;
  $('btn-sample-multi').disabled = !canSample;
  app.formId = one ? one.id : null;
  if (!one) return;

  setField('el-id', one.id);
  fillInputSelect($('el-input'), state.doc.device);
  if (document.activeElement !== $('el-input')) $('el-input').value = one.input;
  const isStick = one.type === 'stick';
  $('el-shape-field').hidden = isStick;
  const currentShape = one.shape === 'circle' ? 'circle' : 'rect';
  for (const b of document.querySelectorAll('.shape-btn')) {
    b.setAttribute('aria-pressed', String(b.dataset.shape === currentShape));
  }
  setField('el-label', one.label);
  const auto = one.labelSize === undefined;
  $('el-labelsize-auto').checked = auto;
  $('el-labelsize').disabled = auto;
  setField('el-labelsize', String(auto ? autoLabelSize(one.label, one.height) : one.labelSize));
  setField('el-x', String(one.x));
  setField('el-y', String(one.y));
  setField('el-width', String(one.width));
  setField('el-height', String(one.height));

  const pad = state.doc.device === 'gamepad';
  $('btn-assign-text').textContent = tr(pad ? 'btn.assignPad' : 'btn.assign');
  $('el-input').title = tr(pad ? 'sel.inputNotePad' : 'sel.inputNote');
  $('btn-assign').disabled = app.modes.mode === MODES.PRESS_TEST;

  const warnings = $('sel-warnings');
  warnings.replaceChildren();
  const add = (key) => {
    const li = document.createElement('li');
    li.textContent = tr(key);
    warnings.appendChild(li);
  };
  if (hiddenLabel(one)) add('warn.labelHidden');
  if (one.width < 16 || one.height < 16) add('warn.small');
}

function renderDraftStatus() {
  const node = $('draft-status');
  if (!app.drafts.available) node.textContent = tr('msg.draftOff');
  else if (app.lastDraftSave) node.textContent = tr('msg.draftSaved', { time: formatTime(app.lastDraftSave) });
  else node.textContent = '';
}

function formatTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(app.lang === 'ja' ? 'ja-JP' : 'en-US', { dateStyle: 'short', timeStyle: 'short' });
}

// ---------------------------------------------------------------------------
// Start overlay & Auto-fit zoom
// ---------------------------------------------------------------------------

function fitZoom() {
  const vp = $('viewport');
  const availW = Math.max(vp.clientWidth - 120, 200);
  const availH = Math.max(vp.clientHeight - 160, 140);
  const { width, height } = app.state.doc;
  const raw = Math.min(availW / width, availH / height, 2);
  const steps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
  let chosen = 0.25;
  for (const s of steps) {
    if (s <= raw) chosen = s;
  }
  app.state.setZoom(chosen);
}

function renderStartOverlay() {
  const overlay = $('start-overlay');
  overlay.hidden = !app.startVisible;
  document.body.dataset.start = String(app.startVisible);
  if (!app.startVisible) return;

  if (app.startDraft) {
    $('start-draft-text').textContent = tr('start.draftMeta', { time: formatTime(app.startDraft.savedAt), n: app.startDraft.layout.elements.length });
    $('start-draft').hidden = false;
  } else {
    $('start-draft').hidden = true;
  }

  const cards = $('start-template-cards');
  cards.replaceChildren();
  for (const tpl of templatesData.templates) {
    const card = buildTemplateCard(tpl, (chosenTpl, layout) => {
      app.draftDecided = true;
      app.state.reset(layout);
      dismissStart();
      fitZoom();
      say('msg.templateLoaded', { name: chosenTpl.name[app.lang] });
    });
    if (card) cards.appendChild(card);
  }
}

function dismissStart() {
  app.startVisible = false;
  app.draftDecided = true;
  $('start-overlay').hidden = true;
  requestRender();
}

function initStart() {
  const draft = app.drafts.load();
  app.startDraft = null;
  if (draft && draft.ok) {
    app.startDraft = draft;
  } else if (draft && !draft.ok) {
    say('msg.draftBroken');
  }
  if (!app.drafts.available) say('msg.draftUnavailable');
  app.startVisible = true;
  renderStartOverlay();
}

$('start-overlay').addEventListener('click', (ev) => {
  const action = ev.target.closest('[data-start-action]')?.dataset.startAction;
  if (!action) return;
  app.draftDecided = true;
  if (action === 'restore-draft' && app.startDraft) {
    app.state.reset(app.startDraft.layout, { dirty: true });
    dismissStart();
    fitZoom();
    say('msg.draftRestored');
    return;
  }
  if (action === 'discard-draft') {
    app.drafts.clear();
    app.startDraft = null;
    $('start-draft').hidden = true;
    say('msg.draftDiscarded');
    return;
  }
  if (action === 'new-keyboardMouse' || action === 'new-gamepad') {
    const device = action === 'new-gamepad' ? 'gamepad' : 'keyboardMouse';
    app.state.reset(newLayout(device));
    dismissStart();
    fitZoom();
    say('msg.newCreated');
    return;
  }
  if (action === 'open') {
    openFile();
  }
});

// ---------------------------------------------------------------------------
// State changes
// ---------------------------------------------------------------------------

app.state.subscribe((kind) => {
  if (kind === 'reset') {
    app.modes.setDevice(app.state.doc.device);
    app.listActive = null;
    app.listAnchor = null;
    app.addSearchQuery = '';
    $('add-search').value = '';
    app.selectCache = {};
  }
  if (kind === 'selection') {
    setActiveTab(app.state.selection.length > 0 ? 'element' : 'look');
  }
  if (kind === 'change' || kind === 'reset') scheduleDraftSave();
  requestRender();
});

function onModesChanged() {
  requestRender();
  updateGamepadLoop();
}

function scheduleDraftSave() {
  if (!app.draftDecided || !app.drafts.available) return;
  clearTimeout(app.draftTimer);
  app.draftTimer = setTimeout(() => {
    const r = app.drafts.save(app.state.doc);
    if (r.ok) {
      app.lastDraftSave = r.savedAt;
      renderDraftStatus();
    }
  }, 400);
}

// ---------------------------------------------------------------------------
// Edit commands
// ---------------------------------------------------------------------------

function editable() {
  return app.modes.mode === MODES.EDIT || app.modes.mode === MODES.TEXT;
}

function runResult(result, okKey, params) {
  if (!result.ok) {
    sayError(result.error);
    return false;
  }
  if (okKey) say(okKey, params);
  return true;
}

const commands = {
  undo() {
    if (!editable()) return;
    if (app.state.undo()) say('msg.undone');
    else say('msg.nothingToUndo');
  },
  redo() {
    if (!editable()) return;
    if (app.state.redo()) say('msg.redone');
    else say('msg.nothingToRedo');
  },
  delete() {
    if (!editable()) return;
    const n = app.state.selection.length;
    runResult(app.state.deleteSelected(), 'msg.deleted', { n });
  },
  duplicate() {
    if (!editable()) return;
    const n = app.state.selection.length;
    runResult(app.state.duplicateSelected(), 'msg.duplicated', { n });
  },
  selectAll() {
    app.state.selectAll();
  },
  deselect() {
    app.state.clearSelection();
  },
  nudge(dx, dy, step) {
    if (!editable()) return;
    const s = step === 'grid' ? Math.max(app.state.grid.size, 1) : 1;
    const r = app.state.moveSelectedBy(dx * s, dy * s);
    if (!r.ok) sayError(r.error);
  },
  align(mode) {
    if (!editable()) return;
    runResult(app.state.alignSelected(mode));
  },
  distribute(axis) {
    if (!editable()) return;
    runResult(app.state.distributeSelected(axis));
  },
  order(where) {
    if (!editable()) return;
    runResult(app.state.reorderSelected(where));
  },
};

// ---------------------------------------------------------------------------
// Dialogs & File I/O
// ---------------------------------------------------------------------------

function openDialog(dlg) {
  if (app.modes.mode === MODES.ASSIGN || app.modes.mode === MODES.PRESS_TEST) app.modes.setMode(MODES.EDIT);
  view.finishDrag();
  if (dlg.id === 'dlg-obs') updateObsRequires();
  if (!dlg.open) dlg.showModal();
}

function closeDialog(dlg) {
  if (dlg.open) dlg.close();
}

function anyDialogOpen() {
  return document.querySelector('dialog[open]') !== null;
}

let pendingContinue = null;

/** Ask before losing unsaved changes; `proceed` runs when it is fine to continue. */
function guardUnsaved(proceed) {
  if (!isDirty()) {
    proceed();
    return;
  }
  pendingContinue = proceed;
  openDialog($('dlg-confirm'));
}

$('dlg-confirm').addEventListener('click', (ev) => {
  const action = ev.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  const proceed = pendingContinue;
  if (action === 'cancel') {
    pendingContinue = null;
    closeDialog($('dlg-confirm'));
  } else if (action === 'discard') {
    pendingContinue = null;
    closeDialog($('dlg-confirm'));
    proceed?.();
  } else if (action === 'export') {
    closeDialog($('dlg-confirm'));
    if (doExport({ showSteps: false })) {
      pendingContinue = null;
      proceed?.();
    }
  }
});
$('dlg-confirm').addEventListener('close', () => {
  pendingContinue = null;
});

function startNew(device) {
  guardUnsaved(() => {
    const form = $('form-new');
    form.querySelector(`input[name="new-device"][value="${device ?? 'keyboardMouse'}"]`).checked = true;
    $('new-name').value = DEFAULT_NAME;
    const [w, h] = DEFAULT_CANVAS[device ?? 'keyboardMouse'];
    $('new-width').value = String(w);
    $('new-height').value = String(h);
    $('new-error').hidden = true;
    openDialog($('dlg-new'));
    $('new-name').focus();
  });
}

$('form-new').addEventListener('change', (ev) => {
  if (ev.target.name === 'new-device') {
    const [w, h] = DEFAULT_CANVAS[ev.target.value];
    $('new-width').value = String(w);
    $('new-height').value = String(h);
  }
});
$('form-new').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const device = $('form-new').querySelector('input[name="new-device"]:checked').value;
  const name = $('new-name').value;
  const errors = [];
  const nameLen = codePointLength(name);
  if (nameLen < 1 || nameLen > LIMITS.nameMax) errors.push({ code: 'STRING_LENGTH', path: '/name' });
  else if (/[\u0000-\u001f\u007f]/.test(name)) errors.push({ code: 'CONTROL_CHAR', path: '/name' });
  const w = parseIntegerText($('new-width').value, 1, LIMITS.canvasMax);
  const h = parseIntegerText($('new-height').value, 1, LIMITS.canvasMax);
  if (!w.ok) errors.push({ code: w.code === 'MISSING_FIELD' ? 'NUMBER_FORMAT' : w.code, path: '/width' });
  if (!h.ok) errors.push({ code: h.code === 'MISSING_FIELD' ? 'NUMBER_FORMAT' : h.code, path: '/height' });
  if (errors.length) {
    $('new-error').textContent = errors.map((e) => formatError(e, app.lang, {}, 'none')).join(' ');
    $('new-error').hidden = false;
    return;
  }
  app.draftDecided = true;
  app.state.reset(newLayout(device, { name, width: w.value, height: h.value }));
  dismissStart();
  fitZoom();
  closeDialog($('dlg-new'));
  say('msg.newCreated');
  $('viewport').focus({ preventScroll: true });
});
$('dlg-new').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-action="cancel"]')) closeDialog($('dlg-new'));
});

function openTemplates() {
  guardUnsaved(() => {
    const list = $('template-list');
    list.replaceChildren();
    for (const tpl of templatesData.templates) {
      const card = buildTemplateCard(tpl, (chosenTpl, layout) => {
        app.draftDecided = true;
        app.state.reset(layout);
        dismissStart();
        fitZoom();
        closeDialog($('dlg-template'));
        say('msg.templateLoaded', { name: chosenTpl.name[app.lang] });
      });
      if (card) list.appendChild(card);
    }
    openDialog($('dlg-template'));
  });
}

$('dlg-template').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-action="cancel"]')) closeDialog($('dlg-template'));
});

function openFile() {
  guardUnsaved(() => $('file-input').click());
}

async function loadDroppedOrPickedFile(file) {
  if (!file) return;
  const r = await readLayoutFile(file);
  if (!r.ok) {
    const ctx = r.bytes ? fileContext(r.bytes) : {};
    showErrorDialog('error.title.open', formatError(r.error, app.lang, ctx, 'file'));
    return;
  }
  app.draftDecided = true;
  app.state.reset(r.layout);
  // A format-2 file brings its look. A style or colour this editor does not
  // have is not an error: the nearest available look is shown.
  let lookMissing = false;
  if (r.look) {
    if (themes.styles.some((s) => s.id === r.look.style)) {
      app.styleId = r.look.style;
      app.colorId = resolveColorId(themes, app.styleId, r.look.color);
      lookMissing = app.colorId !== r.look.color;
    } else {
      lookMissing = true;
    }
  }
  app.savedLook = lookMissing ? '' : `${app.styleId}|${app.colorId}`;
  dismissStart();
  fitZoom();
  if (lookMissing) {
    say('msg.openedLookMissing', { file: file.name, style: r.look.style, color: r.look.color });
  } else {
    say('msg.opened', { file: file.name });
  }
}

$('file-input').addEventListener('change', async () => {
  const input = $('file-input');
  const file = input.files?.[0];
  input.value = '';
  await loadDroppedOrPickedFile(file);
});

// Drag and drop .ofg.json files anywhere onto the window
let dragDepth = 0;
window.addEventListener('dragenter', (ev) => {
  if (!ev.dataTransfer?.types?.includes('Files')) return;
  ev.preventDefault();
  dragDepth += 1;
  $('drop-overlay').hidden = false;
});
window.addEventListener('dragover', (ev) => {
  if (!ev.dataTransfer?.types?.includes('Files')) return;
  ev.preventDefault();
});
window.addEventListener('dragleave', () => {
  if (dragDepth <= 0) return;
  dragDepth -= 1;
  if (dragDepth === 0) $('drop-overlay').hidden = true;
});
window.addEventListener('drop', (ev) => {
  if (!ev.dataTransfer?.files?.length) return;
  ev.preventDefault();
  dragDepth = 0;
  $('drop-overlay').hidden = true;
  const file = ev.dataTransfer.files[0];
  guardUnsaved(() => {
    loadDroppedOrPickedFile(file);
  });
});

/** Export (download). Returns true when the file was handed to the browser. */
function doExport({ showSteps = true } = {}) {
  const look = currentLook();
  const result = exportBytes(app.state.doc, look);
  if (!result.ok) {
    showErrorDialog('error.title.export', formatError(result.error, app.lang, layoutContext(app.state.doc), 'file'));
    return false;
  }
  const name = exportFileName(app.state.doc.name);
  try {
    const blob = new Blob([result.bytes], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.hidden = true;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch {
    showErrorDialog('error.title.export', formatError({ code: 'IO_WRITE_FAILED', path: null, offset: null }, app.lang, {}, 'none'));
    return false;
  }
  app.state.markSaved();
  app.savedLook = `${look.style}|${look.color}`;
  say('msg.exported', { file: name });
  if (showSteps && !app.exportedOnce) openDialog($('dlg-obs'));
  app.exportedOnce = true;
  return true;
}

for (const id of ['dlg-error', 'dlg-obs', 'dlg-help', 'dlg-picker']) {
  $(id).addEventListener('click', (ev) => {
    const action = ev.target.closest('[data-action]')?.dataset.action;
    if (action === 'close') closeDialog($(id));
    if (action === 'obs') {
      closeDialog($(id));
      openDialog($('dlg-obs'));
    }
  });
}

$('picker-search').addEventListener('input', () => {
  app.pickerQuery = $('picker-search').value;
  renderKeyPicker();
});

// ---------------------------------------------------------------------------
// Toolbar, floating bars, and panels
// ---------------------------------------------------------------------------

$('btn-new').addEventListener('click', () => startNew(app.state.doc.device));
$('btn-template').addEventListener('click', openTemplates);
$('btn-empty-template').addEventListener('click', openTemplates);
$('btn-open').addEventListener('click', openFile);
$('btn-export').addEventListener('click', () => doExport());
$('btn-undo').addEventListener('click', commands.undo);
$('btn-redo').addEventListener('click', commands.redo);
$('btn-duplicate').addEventListener('click', commands.duplicate);
$('btn-delete').addEventListener('click', commands.delete);
$('btn-press-add').addEventListener('click', () => {
  if (app.state.doc.elements.length >= LIMITS.elementsMax) {
    sayError({ code: 'TOO_MANY_ELEMENTS', path: '/elements' });
    return;
  }
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (app.startVisible) dismissStart();
  app.assignPurpose = 'add';
  app.modes.startAssign();
});
$('btn-open-picker').addEventListener('click', openKeyPicker);
$('btn-help').addEventListener('click', () => openDialog($('dlg-help')));
for (const b of document.querySelectorAll('[data-align]')) b.addEventListener('click', () => commands.align(b.dataset.align));
for (const b of document.querySelectorAll('[data-distribute]')) b.addEventListener('click', () => commands.distribute(b.dataset.distribute));
for (const b of document.querySelectorAll('[data-order]')) b.addEventListener('click', () => commands.order(b.dataset.order));
$('btn-zoom-in').addEventListener('click', () => app.state.zoomIn());
$('btn-zoom-out').addEventListener('click', () => app.state.zoomOut());
$('btn-zoom-reset').addEventListener('click', () => app.state.setZoom(1));
$('btn-zoom-fit').addEventListener('click', fitZoom);

// Inspector tabs
$('tab-btn-element').addEventListener('click', () => setActiveTab('element'));
$('tab-btn-look').addEventListener('click', () => setActiveTab('look'));
$('btn-canvas-dim').addEventListener('click', () => {
  setActiveTab('look');
  $('canvas-width').focus();
  $('canvas-width').select();
});

// Instant one-click search filter in left panel
$('add-search').addEventListener('input', () => {
  app.addSearchQuery = $('add-search').value;
  renderInlineSearchResults();
});
$('add-search').addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && !ev.isComposing) {
    const first = $('add-search-results').querySelector('[data-add-input-id]');
    if (first && !first.disabled) {
      ev.preventDefault();
      quickAddInput(first.dataset.addInputId);
    }
  } else if (ev.key === 'Escape' && app.addSearchQuery) {
    ev.preventDefault();
    app.addSearchQuery = '';
    $('add-search').value = '';
    renderInlineSearchResults();
  }
});
$('btn-search-clear').addEventListener('click', () => {
  app.addSearchQuery = '';
  $('add-search').value = '';
  renderInlineSearchResults();
  $('add-search').focus();
});

$('lang-select').addEventListener('change', () => {
  app.lang = $('lang-select').value;
  savePrefs();
  applyStaticTexts();
  say('msg.languageChanged');
  requestRender();
});

function commitDocName(inputNode) {
  const r = app.state.setName(inputNode.value);
  if (!r.ok) {
    sayError(r.error);
    inputNode.value = app.state.doc.name;
  }
}
$('layout-name').addEventListener('change', () => commitDocName($('layout-name')));
$('doc-name-input').addEventListener('change', () => commitDocName($('doc-name-input')));
$('doc-name-input').addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && !ev.isComposing) ev.target.blur();
});

$('btn-canvas-apply').addEventListener('click', () => {
  const w = parseIntegerText($('canvas-width').value, 1, LIMITS.canvasMax);
  const h = parseIntegerText($('canvas-height').value, 1, LIMITS.canvasMax);
  const bad = !w.ok ? { ...w, path: '/width' } : !h.ok ? { ...h, path: '/height' } : null;
  if (bad) {
    sayError({ code: bad.code === 'MISSING_FIELD' ? 'NUMBER_FORMAT' : bad.code, path: bad.path, min: bad.min, max: bad.max });
    return;
  }
  const r = app.state.setCanvasSize(w.value, h.value);
  if (!r.ok) {
    sayError(r.error);
    $('canvas-width').value = String(app.state.doc.width);
    $('canvas-height').value = String(app.state.doc.height);
  }
});
for (const id of ['canvas-width', 'canvas-height']) {
  $(id).addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && !ev.isComposing) $('btn-canvas-apply').click();
  });
}

$('grid-enabled').addEventListener('change', () => app.state.setGrid({ enabled: $('grid-enabled').checked }));
$('grid-size').addEventListener('change', () => app.state.setGrid({ size: Number($('grid-size').value) }));

// Background swatches
for (const b of document.querySelectorAll('.bg-swatch')) {
  b.addEventListener('click', () => {
    app.background = b.dataset.bg;
    requestRender();
  });
}

// Color select (kept synced with SVG swatches for keyboard / search users)
$('color-select').addEventListener('change', () => {
  app.colorId = resolveColorId(themes, app.styleId, $('color-select').value);
  requestRender();
});

// Selected element fields: one change = one undo step.
function updateFormElement(props, fieldId) {
  const id = app.formId;
  if (!id) return;
  const r = app.state.updateElement(id, props);
  if (!r.ok) {
    sayError(r.error);
    if (fieldId) $(fieldId).classList.add('invalid');
    requestRender();
    const e = app.state.element(id);
    if (e && fieldId) {
      const key = { 'el-id': 'id', 'el-label': 'label', 'el-x': 'x', 'el-y': 'y', 'el-width': 'width', 'el-height': 'height', 'el-labelsize': 'labelSize' }[fieldId];
      if (key) $(fieldId).value = String(e[key] ?? autoLabelSize(e.label, e.height));
    }
    return;
  }
  if (fieldId) $(fieldId).classList.remove('invalid');
  if (r.id && app.listActive === id) app.listActive = r.id;
  if (r.belowRecommended) say('msg.belowRecommended');
}

$('el-id').addEventListener('change', () => updateFormElement({ id: $('el-id').value }, 'el-id'));
$('el-input').addEventListener('change', () => updateFormElement({ input: $('el-input').value }, null));
for (const b of document.querySelectorAll('.shape-btn')) {
  b.addEventListener('click', () => updateFormElement({ shape: b.dataset.shape }, null));
}
$('el-label').addEventListener('change', () => updateFormElement({ label: $('el-label').value }, 'el-label'));
for (const [field, key, min, max] of [
  ['el-x', 'x', 0, LIMITS.coordinateMax],
  ['el-y', 'y', 0, LIMITS.coordinateMax],
  ['el-width', 'width', 1, LIMITS.elementSizeMax],
  ['el-height', 'height', 1, LIMITS.elementSizeMax],
  ['el-labelsize', 'labelSize', LIMITS.labelSizeMin, LIMITS.labelSizeMax],
]) {
  $(field).addEventListener('change', () => {
    const v = parseIntegerText($(field).value, min, max);
    if (!v.ok) {
      const index = app.state.indexOf(app.formId);
      sayError({ code: v.code === 'MISSING_FIELD' ? 'NUMBER_FORMAT' : v.code, path: `/elements/${index}/${key}`, min, max });
      $(field).classList.add('invalid');
      const e = app.state.element(app.formId);
      if (e) $(field).value = String(e[key] ?? autoLabelSize(e.label, e.height));
      return;
    }
    updateFormElement({ [key]: v.value }, field);
  });
}
$('el-labelsize-auto').addEventListener('change', () => {
  const e = app.state.element(app.formId);
  if (!e) return;
  if ($('el-labelsize-auto').checked) updateFormElement({ labelSize: null }, null);
  else updateFormElement({ labelSize: autoLabelSize(e.label, e.height) }, null);
});

// Click preview: hold the button to see the pressed look of the selected inputs.
function wireSampleButton(node) {
  const startSample = () => {
    const inputs = app.state.selectedElements().map((e) => e.input);
    app.modes.setSample(inputs);
  };
  const stopSample = () => app.modes.clearSample();
  node.addEventListener('pointerdown', (ev) => {
    if (ev.button === 0) startSample();
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) node.addEventListener(type, stopSample);
  node.addEventListener('keydown', (ev) => {
    if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) {
      ev.preventDefault();
      ev.stopPropagation();
      startSample();
    }
  });
  node.addEventListener('keyup', (ev) => {
    if (ev.key === ' ' || ev.key === 'Enter') stopSample();
  });
}
wireSampleButton($('btn-sample'));
wireSampleButton($('btn-sample-multi'));

// Mode switch: Edit vs Press Test, and "press a key to assign"
$('btn-mode-edit').addEventListener('click', () => {
  if (app.modes.mode === MODES.PRESS_TEST) {
    app.modes.stopPressTest();
    say('msg.pressTestStopped');
  } else if (app.modes.mode === MODES.ASSIGN) {
    app.assignPurpose = 'reassign';
    app.modes.cancelAssign();
    say('msg.assignCancelled');
  }
});
$('btn-press-test').addEventListener('click', () => {
  if (app.startVisible) dismissStart();
  const on = app.modes.togglePressTest();
  say(on ? 'msg.pressTestStarted' : 'msg.pressTestStopped');
});
$('btn-assign').addEventListener('click', () => {
  if (app.state.selection.length !== 1) {
    say('msg.assignNeedsOne', {}, true);
    return;
  }
  app.assignPurpose = 'reassign';
  app.modes.startAssign();
});
$('btn-mode-cancel').addEventListener('click', () => {
  if (app.modes.mode === MODES.ASSIGN) {
    app.assignPurpose = 'reassign';
    app.modes.cancelAssign();
    say('msg.assignCancelled');
  } else if (app.modes.mode === MODES.PRESS_TEST) {
    app.modes.stopPressTest();
    say('msg.pressTestStopped');
  }
});

function applyAssigned(input) {
  if (app.assignPurpose === 'add') {
    app.assignPurpose = 'reassign';
    quickAddInput(input);
    return;
  }
  const id = app.state.selection.length === 1 ? app.state.selection[0] : null;
  if (!id) {
    say('msg.assignNeedsOne', {}, true);
    return;
  }
  const r = app.state.updateElement(id, { input });
  if (!r.ok) {
    sayError(r.error);
    return;
  }
  const info = INPUTS.get(input);
  say('msg.assigned', { id: r.id ?? id, input: info ? info.name[app.lang] : input });
}

function handleModeAction(action) {
  switch (action.type) {
    case 'assigned':
      applyAssigned(action.input);
      break;
    case 'unmapped':
      if (action.jisUnsupported) say('msg.jisUnsupported', { legend: action.jisUnsupported.legend[app.lang] }, true);
      else say('msg.unmapped', {}, true);
      break;
    case 'needPadButton':
      say('msg.needPad', {}, true);
      break;
    case 'assignCancelled':
      app.assignPurpose = 'reassign';
      say('msg.assignCancelled');
      break;
    case 'pressTestStopped':
      say('msg.pressTestStopped');
      break;
    default:
      break;
  }
}

// Assign zone: mouse buttons and the wheel while waiting for an input.
const zone = $('assign-zone');
zone.addEventListener('mousedown', (ev) => {
  if (app.modes.mode !== MODES.ASSIGN) return;
  ev.preventDefault();
  handleModeAction(app.modes.mouseDown(ev.button));
});
zone.addEventListener('contextmenu', (ev) => ev.preventDefault());
zone.addEventListener('auxclick', (ev) => ev.preventDefault());
zone.addEventListener(
  'wheel',
  (ev) => {
    if (app.modes.mode !== MODES.ASSIGN) return;
    ev.preventDefault();
    handleModeAction(app.modes.wheel(ev.deltaY));
  },
  { passive: false },
);

// Element list: click / keyboard selection (listbox pattern)
const list = $('element-list');
list.addEventListener('click', (ev) => {
  const item = ev.target.closest('.element-item');
  if (!item || !editable()) return;
  const id = item.dataset.id;
  const ids = app.state.doc.elements.map((e) => e.id);
  if (ev.shiftKey && app.listAnchor && ids.includes(app.listAnchor)) {
    const a = ids.indexOf(app.listAnchor);
    const b = ids.indexOf(id);
    app.state.setSelection(ids.slice(Math.min(a, b), Math.max(a, b) + 1));
  } else if (ev.ctrlKey || ev.metaKey) {
    app.state.toggleSelection(id);
    app.listAnchor = id;
  } else {
    app.state.setSelection([id]);
    app.listAnchor = id;
  }
  app.listActive = id;
  if (app.state.selection.length > 0) setActiveTab('element');
  requestRender();
});
list.addEventListener('keydown', (ev) => {
  if (app.modes.mode !== MODES.EDIT) return;
  const ids = app.state.doc.elements.map((e) => e.id);
  if (ids.length === 0) return;
  let index = ids.indexOf(app.listActive);
  let handled = true;
  if (ev.key === 'ArrowDown') index = Math.min(ids.length - 1, index + 1);
  else if (ev.key === 'ArrowUp') index = Math.max(0, index < 0 ? 0 : index - 1);
  else if (ev.key === 'Home') index = 0;
  else if (ev.key === 'End') index = ids.length - 1;
  else if (ev.key === ' ') {
    if (index >= 0) app.state.toggleSelection(ids[index]);
  } else if (ev.key === 'Enter') {
    if (index >= 0) app.state.setSelection([ids[index]]);
  } else handled = false;
  if (!handled) return;
  ev.preventDefault();
  ev.stopPropagation();
  if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) {
    const id = ids[index];
    if (ev.shiftKey) app.state.setSelection([...app.state.selection, id]);
    else app.state.setSelection([id]);
    app.listAnchor = ev.shiftKey ? app.listAnchor : id;
  }
  app.listActive = ids[index];
  requestRender();
});

// ---------------------------------------------------------------------------
// Keyboard, mouse and focus (the four input states)
// ---------------------------------------------------------------------------

function isTextField(node) {
  return node instanceof HTMLInputElement ? node.type === 'text' || node.type === 'number' || node.type === 'search' : node instanceof HTMLTextAreaElement || node?.isContentEditable === true;
}

function isFormControl(node) {
  return node instanceof HTMLInputElement || node instanceof HTMLSelectElement || node instanceof HTMLTextAreaElement;
}

function keyFields(ev) {
  return {
    code: ev.code,
    key: ev.key,
    ctrlKey: ev.ctrlKey,
    metaKey: ev.metaKey,
    shiftKey: ev.shiftKey,
    altKey: ev.altKey,
    isComposing: ev.isComposing,
    keyCode: ev.keyCode,
    repeat: ev.repeat,
  };
}

document.addEventListener('focusin', (ev) => {
  if (isTextField(ev.target)) {
    const cancelled = app.modes.focusText();
    if (cancelled) {
      app.assignPurpose = 'reassign';
      say('msg.modeEndedByFocus', { mode: tr(`mode.${cancelled}`) });
    }
  }
});
document.addEventListener('focusout', (ev) => {
  if (isTextField(ev.target) && !isTextField(ev.relatedTarget)) app.modes.blurText();
});

document.addEventListener('keydown', (ev) => {
  if (anyDialogOpen()) return;
  const action = app.modes.keyDown(keyFields(ev));
  if (action.type === 'shortcut') {
    if (isFormControl(ev.target) && !(ev.ctrlKey || ev.metaKey)) return;
    if (isFormControl(ev.target) && ['selectAll', 'undo', 'redo'].includes(action.name)) return;
    ev.preventDefault();
    switch (action.name) {
      case 'nudge':
        commands.nudge(action.dx, action.dy, action.step);
        break;
      case 'export':
        doExport();
        break;
      case 'open':
        openFile();
        break;
      default:
        commands[action.name]?.();
    }
    return;
  }
  if (action.preventDefault) ev.preventDefault();
  handleModeAction(action);
});
document.addEventListener('keyup', (ev) => {
  if (anyDialogOpen()) return;
  const action = app.modes.keyUp(keyFields(ev));
  if (action.preventDefault) ev.preventDefault();
});

// Press test: real mouse buttons and the wheel anywhere on the page.
window.addEventListener(
  'mousedown',
  (ev) => {
    if (app.modes.mode !== MODES.PRESS_TEST || anyDialogOpen()) return;
    const action = app.modes.mouseDown(ev.button);
    if (action.preventDefault) ev.preventDefault();
  },
  true,
);
window.addEventListener(
  'mouseup',
  (ev) => {
    if (app.modes.mode !== MODES.PRESS_TEST) return;
    const action = app.modes.mouseUp(ev.button);
    if (action.preventDefault) ev.preventDefault();
  },
  true,
);
window.addEventListener('contextmenu', (ev) => {
  if (app.modes.mode === MODES.PRESS_TEST || app.modes.mode === MODES.ASSIGN) ev.preventDefault();
});
window.addEventListener('auxclick', (ev) => {
  if (app.modes.mode === MODES.PRESS_TEST || app.modes.mode === MODES.ASSIGN) ev.preventDefault();
});
window.addEventListener(
  'wheel',
  (ev) => {
    if (app.modes.mode !== MODES.PRESS_TEST || anyDialogOpen()) return;
    ev.preventDefault();
    app.modes.wheel(ev.deltaY);
  },
  { passive: false },
);

// Losing the focus or hiding the tab: drop held inputs, flashes, timers and drags.
function suspendInput() {
  view.finishDrag();
  if (app.modes.suspend()) {
    app.assignPurpose = 'reassign';
    say('msg.modeEndedByBlur');
  }
}
window.addEventListener('blur', suspendInput);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') suspendInput();
});

// Gamepad polling, only while assigning or in the press test of a gamepad layout.
function updateGamepadLoop() {
  const want = app.modes.wantsGamepad() && typeof navigator.getGamepads === 'function';
  if (want && app.padLoop === null) {
    const tick = () => {
      if (!app.modes.wantsGamepad()) {
        app.padLoop = null;
        return;
      }
      const down = new Set();
      let stick = { x: 0, y: 0 };
      for (const pad of navigator.getGamepads()) {
        if (!pad || !pad.connected) continue;
        for (const i of pressedPadIndexes(pad.buttons)) down.add(i);
        const ax = arcadeStickAxis(pad);
        if (ax.x !== 0 || ax.y !== 0) stick = ax;
      }
      handleModeAction(app.modes.padState([...down], { 'pad.arcade_stick': stick }));
      app.padLoop = requestAnimationFrame(tick);
    };
    app.padLoop = requestAnimationFrame(tick);
  } else if (!want && app.padLoop !== null) {
    cancelAnimationFrame(app.padLoop);
    app.padLoop = null;
  }
}

// Unsaved changes: the browser asks before the tab is closed.
window.addEventListener('beforeunload', (ev) => {
  if (isDirty()) {
    ev.preventDefault();
    ev.returnValue = '';
  }
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

applyStaticTexts();
setActiveTab('look');
render();
initStart();
