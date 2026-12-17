// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Strict JSON reader for custom layout files. It reads the original bytes
// (Uint8Array) itself instead of JSON.parse, so it keeps what JSON.parse
// throws away: the number text as written, member names after escape
// decoding (to find duplicates) and the byte offset of every value.
// Same rules and results as src/logic/custom-layout-json.cpp; see
// Docs/custom-layout/format-v1.md, chapter 3.

import { makeError } from './errors.js';

export const MAX_FILE_BYTES = 1048576; // 1 MiB, the BOM included
export const MAX_JSON_DEPTH = 32; // the root object is level 1

const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

/**
 * Offset of the first ill-formed UTF-8 sequence in [start, end), or -1.
 * (Unicode Table 3-7: no overlong forms, no surrogates, nothing above U+10FFFF.)
 */
export function findInvalidUtf8(bytes, start = 0, end = bytes.length) {
  let i = start;
  while (i < end) {
    const c = bytes[i];
    if (c < 0x80) {
      i += 1;
      continue;
    }
    let len;
    let lo = 0x80;
    let hi = 0xbf;
    if (c >= 0xc2 && c <= 0xdf) {
      len = 2;
    } else if (c === 0xe0) {
      len = 3;
      lo = 0xa0;
    } else if ((c >= 0xe1 && c <= 0xec) || c === 0xee || c === 0xef) {
      len = 3;
    } else if (c === 0xed) {
      len = 3;
      hi = 0x9f;
    } else if (c === 0xf0) {
      len = 4;
      lo = 0x90;
    } else if (c >= 0xf1 && c <= 0xf3) {
      len = 4;
    } else if (c === 0xf4) {
      len = 4;
      hi = 0x8f;
    } else {
      return i;
    }
    if (i + len > end) return i;
    if (bytes[i + 1] < lo || bytes[i + 1] > hi) return i;
    for (let k = 2; k < len; k += 1) {
      if (bytes[i + k] < 0x80 || bytes[i + k] > 0xbf) return i;
    }
    i += len;
  }
  return -1;
}

/** JSON Pointer token: "~" -> "~0", "/" -> "~1". */
export function pointerEscape(key) {
  return key.replace(/~/g, '~0').replace(/\//g, '~1');
}

function isWs(c) {
  return c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d;
}

function hexValue(c) {
  if (c >= 0x30 && c <= 0x39) return c - 0x30;
  if (c >= 0x61 && c <= 0x66) return c - 0x61 + 10;
  if (c >= 0x41 && c <= 0x46) return c - 0x41 + 10;
  return -1;
}

function isNumberChar(c) {
  return (c >= 0x30 && c <= 0x39) || c === 0x2b || c === 0x2d || c === 0x2e || c === 0x65 || c === 0x45;
}

const JSON_NUMBER = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?$/;

class ParseFailure {
  constructor(error) {
    this.error = error;
  }
}

/**
 * A parsed value:
 *  { kind: 'null'|'bool'|'number'|'string'|'array'|'object', offset,
 *    value (bool), text (number token / decoded string),
 *    items (array), keys, keyOffsets, values (object, document order) }
 */
class Reader {
  constructor(bytes, start) {
    this.d = bytes;
    this.n = bytes.length;
    this.p = start;
    this.path = [];
  }

  fail(code, offset, path = null) {
    throw new ParseFailure(makeError(code, path, offset));
  }

  skipWs() {
    while (this.p < this.n && isWs(this.d[this.p])) this.p += 1;
  }

  readDocument() {
    this.skipWs();
    if (this.p >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
    const root = this.parseValue(0);
    this.skipWs();
    if (this.p < this.n) this.fail('JSON_TRAILING_DATA', this.p);
    return root;
  }

  parseValue(depth) {
    if (this.p >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
    const c = this.d[this.p];
    if (c === 0x7b || c === 0x5b) {
      if (depth + 1 > MAX_JSON_DEPTH) this.fail('JSON_TOO_DEEP', this.p);
      return c === 0x7b ? this.parseObject(depth + 1) : this.parseArray(depth + 1);
    }
    if (c === 0x22) {
      const offset = this.p;
      return { kind: 'string', offset, text: this.parseString() };
    }
    if (c === 0x2d || (c >= 0x30 && c <= 0x39)) return this.parseNumber();
    if (c === 0x74) return this.parseLiteral('true', 'bool', true);
    if (c === 0x66) return this.parseLiteral('false', 'bool', false);
    if (c === 0x6e) return this.parseLiteral('null', 'null', null);
    return this.fail('JSON_SYNTAX', this.p);
  }

  parseLiteral(word, kind, value) {
    const start = this.p;
    for (let i = 0; i < word.length; i += 1) {
      if (start + i >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
      if (this.d[start + i] !== word.charCodeAt(i)) this.fail('JSON_SYNTAX', start);
    }
    this.p = start + word.length;
    return { kind, offset: start, value };
  }

  parseNumber() {
    const start = this.p;
    while (this.p < this.n && isNumberChar(this.d[this.p])) this.p += 1;
    let text = '';
    for (let i = start; i < this.p; i += 1) text += String.fromCharCode(this.d[i]);
    if (!JSON_NUMBER.test(text)) this.fail('JSON_INVALID_NUMBER', start);
    return { kind: 'number', offset: start, text };
  }

  readHex4(at, esc) {
    let value = 0;
    for (let i = 0; i < 4; i += 1) {
      if (at + i >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
      const h = hexValue(this.d[at + i]);
      if (h < 0) this.fail('JSON_INVALID_ESCAPE', esc);
      value = value * 16 + h;
    }
    return value;
  }

  /** A low surrogate escape at `at`, or -1 (never fails). */
  peekLowSurrogate(at) {
    if (at + 6 > this.n || this.d[at] !== 0x5c || this.d[at + 1] !== 0x75) return -1;
    let value = 0;
    for (let i = 0; i < 4; i += 1) {
      const h = hexValue(this.d[at + 2 + i]);
      if (h < 0) return -1;
      value = value * 16 + h;
    }
    return value >= 0xdc00 && value <= 0xdfff ? value : -1;
  }

  parseString() {
    this.p += 1; // opening quote
    let out = '';
    let runStart = this.p;
    const flush = () => {
      if (this.p > runStart) out += utf8Decoder.decode(this.d.subarray(runStart, this.p));
    };
    for (;;) {
      if (this.p >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
      const c = this.d[this.p];
      if (c === 0x22) {
        flush();
        this.p += 1;
        return out;
      }
      if (c < 0x20) this.fail('JSON_CONTROL_CHAR', this.p);
      if (c !== 0x5c) {
        this.p += 1;
        continue;
      }
      flush();
      const esc = this.p;
      if (this.p + 1 >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
      const e = this.d[this.p + 1];
      const simple = { 0x22: '"', 0x5c: '\\', 0x2f: '/', 0x62: '\b', 0x66: '\f', 0x6e: '\n', 0x72: '\r', 0x74: '\t' }[e];
      if (simple !== undefined) {
        out += simple;
        this.p += 2;
      } else if (e === 0x75) {
        let cp = this.readHex4(this.p + 2, esc);
        this.p += 6;
        if (cp >= 0xd800 && cp <= 0xdbff) {
          const low = this.peekLowSurrogate(this.p);
          if (low < 0) this.fail('JSON_LONE_SURROGATE', esc);
          this.p += 6;
          cp = 0x10000 + (cp - 0xd800) * 0x400 + (low - 0xdc00);
        } else if (cp >= 0xdc00 && cp <= 0xdfff) {
          this.fail('JSON_LONE_SURROGATE', esc);
        }
        out += String.fromCodePoint(cp);
      } else {
        this.fail('JSON_INVALID_ESCAPE', esc);
      }
      runStart = this.p;
    }
  }

  currentPath() {
    return this.path.map((s) => `/${s}`).join('');
  }

  parseObject(depth) {
    const node = { kind: 'object', offset: this.p, keys: [], keyOffsets: [], values: [] };
    this.p += 1;
    this.skipWs();
    if (this.p >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
    if (this.d[this.p] === 0x7d) {
      this.p += 1;
      return node;
    }
    const seen = new Set();
    for (;;) {
      if (this.p >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
      if (this.d[this.p] !== 0x22) this.fail('JSON_SYNTAX', this.p);
      const keyOffset = this.p;
      const key = this.parseString();
      if (seen.has(key)) {
        this.fail('DUPLICATE_KEY', keyOffset, `${this.currentPath()}/${pointerEscape(key)}`);
      }
      seen.add(key);
      this.skipWs();
      if (this.p >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
      if (this.d[this.p] !== 0x3a) this.fail('JSON_SYNTAX', this.p);
      this.p += 1;
      this.skipWs();
      this.path.push(pointerEscape(key));
      const value = this.parseValue(depth);
      this.path.pop();
      node.keys.push(key);
      node.keyOffsets.push(keyOffset);
      node.values.push(value);
      this.skipWs();
      if (this.p >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
      const c = this.d[this.p];
      if (c === 0x2c) {
        this.p += 1;
        this.skipWs();
        continue;
      }
      if (c === 0x7d) {
        this.p += 1;
        return node;
      }
      this.fail('JSON_SYNTAX', this.p);
    }
  }

  parseArray(depth) {
    const node = { kind: 'array', offset: this.p, items: [] };
    this.p += 1;
    this.skipWs();
    if (this.p >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
    if (this.d[this.p] === 0x5d) {
      this.p += 1;
      return node;
    }
    for (;;) {
      this.path.push(String(node.items.length));
      const value = this.parseValue(depth);
      this.path.pop();
      node.items.push(value);
      this.skipWs();
      if (this.p >= this.n) this.fail('JSON_UNEXPECTED_END', this.n);
      const c = this.d[this.p];
      if (c === 0x2c) {
        this.p += 1;
        this.skipWs();
        continue;
      }
      if (c === 0x5d) {
        this.p += 1;
        return node;
      }
      this.fail('JSON_SYNTAX', this.p);
    }
  }
}

/** The member with this name, or undefined. */
export function findMember(node, key) {
  const i = node.keys.indexOf(key);
  return i < 0 ? undefined : node.values[i];
}

/**
 * Steps 1-4 of the format: size, BOM, UTF-8, JSON (with duplicate names).
 * @param {Uint8Array} bytes
 * @param {{limitSize?: boolean}} [options] limitSize=false skips the 1 MiB check
 * @returns {{ok: true, root: object} | {ok: false, error: import('./errors.js').LayoutError}}
 */
export function readJsonDocument(bytes, { limitSize = true } = {}) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError('readJsonDocument needs a Uint8Array');
  }
  const n = bytes.length;
  // 1. Size, before anything else is read.
  if (limitSize && n > MAX_FILE_BYTES) {
    return { ok: false, error: makeError('FILE_TOO_LARGE') };
  }
  // 2. One BOM is skipped; a second one is an error.
  const bomAt = (i) => i + 3 <= n && bytes[i] === 0xef && bytes[i + 1] === 0xbb && bytes[i + 2] === 0xbf;
  let start = 0;
  if (bomAt(0)) {
    start = 3;
    if (bomAt(3)) return { ok: false, error: makeError('BOM_DUPLICATE', null, 3) };
  }
  // 3. UTF-8 of the whole file.
  const bad = findInvalidUtf8(bytes, start);
  if (bad >= 0) return { ok: false, error: makeError('UTF8_INVALID', null, bad) };
  // 4. JSON.
  try {
    return { ok: true, root: new Reader(bytes, start).readDocument() };
  } catch (e) {
    if (e instanceof ParseFailure) return { ok: false, error: e.error };
    throw e;
  }
}
