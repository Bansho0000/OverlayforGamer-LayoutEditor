// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Opening and exporting .ofg.json files in the browser (requirements W05).
// The file is read as bytes (arrayBuffer) and checked by the shared reader;
// nothing is sent anywhere. Exported bytes are the canonical form (UTF-8, no
// BOM) from the shared writer.
//
// The look (style, color) of a format-2 file is returned apart from the
// layout: the editor keeps layouts in format 1 and writes the look chosen
// on the screen when it exports.

import {
  FORMAT_VERSION,
  FORMAT_VERSION_WITH_LOOK,
  MAX_FILE_BYTES,
  parseLayout,
  writeLayout,
} from '../format/layout-format.js';
import { makeError } from '../format/errors.js';

export const FILE_EXTENSION = '.ofg.json';

/**
 * Download file name from the layout name. The name is only a suggestion
 * for the browser's download (it is never used as a path): characters that
 * Windows does not allow in file names become "_".
 */
export function exportFileName(name) {
  let base = String(name ?? '')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_')
    .replace(/^[\s.]+|[\s.]+$/g, '');
  base = [...base].slice(0, 64).join('');
  if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(base)) base = `_${base}`;
  if (base === '') base = 'layout';
  return `${base}${FILE_EXTENSION}`;
}

/**
 * Read a File / Blob the user chose.
 * @param {{size: number, arrayBuffer: () => Promise<ArrayBuffer>}} file
 * @returns {Promise<{ok: true, layout: object, look: {style: string, color: string}|null, bytes: Uint8Array} | {ok: false, error: object, bytes: Uint8Array|null}>}
 *   layout is in format 1; look is the style and color of a format-2 file (null for format 1)
 */
export async function readLayoutFile(file) {
  // Too large: refused before the contents are read (format-v1 3.1).
  if (typeof file.size === 'number' && file.size > MAX_FILE_BYTES) {
    return { ok: false, error: makeError('FILE_TOO_LARGE'), bytes: null };
  }
  let bytes;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return { ok: false, error: makeError('IO_READ_FAILED'), bytes: null };
  }
  const result = parseLayout(bytes);
  if (!result.ok) return { ok: false, error: result.error, bytes };
  return { ok: true, ...splitLook(result.layout), bytes };
}

/** A parsed layout as a format-1 layout and its look (null for format 1). */
export function splitLook(layout) {
  if (layout.formatVersion !== FORMAT_VERSION_WITH_LOOK) return { layout, look: null };
  const { style, color, ...rest } = layout;
  return { layout: { ...rest, formatVersion: FORMAT_VERSION }, look: { style, color } };
}

/**
 * Bytes to export (canonical form) or the error. Empty layouts are refused
 * (ELEMENTS_EMPTY). With a look the file is format 2 (the look is written
 * after device); without one the layout is written as it is.
 */
export function exportBytes(layout, look = null) {
  if (!look) return writeLayout(layout);
  const { formatVersion: _v, name, device, style: _s, color: _c, ...rest } = layout;
  return writeLayout({ formatVersion: FORMAT_VERSION_WITH_LOOK, name, device, style: look.style, color: look.color, ...rest });
}
