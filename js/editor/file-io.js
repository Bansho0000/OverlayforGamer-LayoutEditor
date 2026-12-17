// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Opening and exporting .ofg.json files in the browser (requirements W05).
// The file is read as bytes (arrayBuffer) and checked by the shared reader;
// nothing is sent anywhere. Exported bytes are the canonical form (UTF-8, no
// BOM) from the shared writer.

import { MAX_FILE_BYTES, parseLayout, writeLayout } from '../format/layout-format.js';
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
 * @returns {Promise<{ok: true, layout: object, bytes: Uint8Array} | {ok: false, error: object, bytes: Uint8Array|null}>}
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
  return { ok: true, layout: result.layout, bytes };
}

/** Bytes to export (canonical form) or the error. Empty layouts are refused (ELEMENTS_EMPTY). */
export function exportBytes(layout) {
  return writeLayout(layout);
}
