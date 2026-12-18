// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Versions shown on the editor screen (requirements 4.2, step 2).
// The editor version, the file format version and the plugin version are
// separate numbers.

/** Version of this web editor. */
export const EDITOR_VERSION = '0.3.0';

/**
 * File format version this editor writes (.ofg.json). It reads 1 and 2;
 * version 2 adds the style and colour.
 */
export const SUPPORTED_FORMAT_VERSION = 2;

/**
 * Plugin that can load the files this editor writes (format 2): v0.5.0 and
 * later. v0.4.0 reads only format 1 and says the file needs a newer plugin.
 * `released: false` shows the version as planned, not released yet.
 */
export const PLUGIN_SUPPORT = Object.freeze({
  minVersion: '0.5.0',
  released: true,
  currentWithoutSupport: '0.4.0',
});

/**
 * Compares two "MAJOR.MINOR.PATCH" versions: negative when a is older than b,
 * 0 when equal, positive when newer. Missing parts count as 0.
 */
export function compareVersions(a, b) {
  const pa = String(a).split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Plugin needed to load a layout (requirements 0.6.0, 4.4). Some inputs need
 * a newer plugin than the file format does (`minPlugin` in inputs.json, such
 * as the extra pad buttons of v0.6.0): the newest of those wins, otherwise
 * PLUGIN_SUPPORT.minVersion.
 *   - version   oldest plugin that can load the layout
 *   - old       newest plugin that cannot load it (shown as "v{old} and older")
 *   - released  false while `version` is PLUGIN_SUPPORT.minVersion and that is
 *               not released yet
 * @param {Array<{input: string}>} elements the layout's elements
 * @param {Map<string, {minPlugin?: string}>} inputsById input table by ID
 */
export function requiredPlugin(elements, inputsById) {
  let version = PLUGIN_SUPPORT.minVersion;
  for (const element of elements ?? []) {
    const min = inputsById.get(element?.input)?.minPlugin;
    if (typeof min === 'string' && compareVersions(min, version) > 0) version = min;
  }
  if (version === PLUGIN_SUPPORT.minVersion) {
    return { version, old: PLUGIN_SUPPORT.currentWithoutSupport, released: PLUGIN_SUPPORT.released };
  }
  // The minPlugin versions are the release after PLUGIN_SUPPORT.minVersion
  // (0.5.0 -> 0.6.0), so minVersion is the newest one that cannot load the
  // layout. The editor is published only after that plugin (released).
  return { version, old: PLUGIN_SUPPORT.minVersion, released: true };
}
