// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Versions shown on the editor screen (requirements 4.2, step 2).
// The editor version, the file format version and the plugin version are
// separate numbers.

/** Version of this web editor. */
export const EDITOR_VERSION = '0.2.0';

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
