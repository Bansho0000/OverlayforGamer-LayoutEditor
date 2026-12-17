// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Error codes of the custom layout file (.ofg.json, format version 1).
// Same names and categories as the plugin (src/logic/custom-layout-errors.*);
// see Docs/custom-layout/format-v1.md, chapter 4.

/** Error code -> category ("format" | "unsupported" | "value" | "render" | "io"). */
export const ERROR_CATEGORY = Object.freeze({
  // format: the file is not a well-formed format-1 document
  FILE_TOO_LARGE: 'format',
  BOM_DUPLICATE: 'format',
  UTF8_INVALID: 'format',
  JSON_SYNTAX: 'format',
  JSON_UNEXPECTED_END: 'format',
  JSON_TRAILING_DATA: 'format',
  JSON_INVALID_NUMBER: 'format',
  JSON_INVALID_ESCAPE: 'format',
  JSON_LONE_SURROGATE: 'format',
  JSON_CONTROL_CHAR: 'format',
  JSON_TOO_DEEP: 'format',
  MISSING_FIELD: 'format',
  TYPE_MISMATCH: 'format',
  NUMBER_FORMAT: 'format',
  // unsupported: version, member, device, element type or input unknown
  UNSUPPORTED_VERSION: 'unsupported',
  UNKNOWN_FIELD: 'unsupported',
  UNKNOWN_DEVICE: 'unsupported',
  UNKNOWN_ELEMENT_TYPE: 'unsupported',
  UNKNOWN_SHAPE: 'unsupported',
  UNKNOWN_INPUT: 'unsupported',
  // value: range, length, duplicates, device mismatch
  DUPLICATE_KEY: 'value',
  DUPLICATE_ID: 'value',
  OUT_OF_RANGE: 'value',
  OUT_OF_CANVAS: 'value',
  STRING_LENGTH: 'value',
  CONTROL_CHAR: 'value',
  INVALID_ID: 'value',
  INPUT_DEVICE_MISMATCH: 'value',
  ELEMENTS_EMPTY: 'value',
  TOO_MANY_ELEMENTS: 'value',
  // render / io: not produced by the parser (editor and plugin use them)
  RENDER_LIMIT_EXCEEDED: 'render',
  RENDER_FAILED: 'render',
  IO_READ_FAILED: 'io',
  IO_WRITE_FAILED: 'io',
});

/**
 * @typedef {object} LayoutError
 * @property {string} code      e.g. "DUPLICATE_KEY"
 * @property {string} category  e.g. "value"
 * @property {string|null} path JSON Pointer ("" = root), or null
 * @property {number|null} offset byte offset in the original file (BOM included), or null
 * @property {string} [edge]    OUT_OF_CANVAS only: "right" | "bottom"
 */

/** @returns {LayoutError} */
export function makeError(code, path = null, offset = null, edge = undefined) {
  const category = ERROR_CATEGORY[code];
  if (!category) {
    throw new Error(`unknown error code ${code}`);
  }
  const error = { code, category, path, offset };
  if (edge !== undefined) {
    error.edge = edge;
  }
  return error;
}
