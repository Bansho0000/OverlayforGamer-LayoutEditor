// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Versions shown on the editor screen (requirements 4.2, step 2).
// The editor version, the file format version and the plugin version are
// separate numbers.

/** Version of this web editor. */
export const EDITOR_VERSION = '0.1.0';

/** File format version this editor reads and writes (.ofg.json). */
export const SUPPORTED_FORMAT_VERSION = 1;

/**
 * Plugin that can load the files this editor writes. The current plugin
 * (v0.3.0) cannot load custom layouts; the first version that can is not
 * released yet. Change `released` and `minVersion` when it is.
 */
export const PLUGIN_SUPPORT = Object.freeze({
  minVersion: '0.4.0',
  released: false,
  currentWithoutSupport: '0.3.0',
});
