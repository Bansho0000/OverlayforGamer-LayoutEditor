// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Draft kept on this device (browser localStorage) to recover from a closed
// tab (requirements F09, W05). Only this browser on this device; nothing is
// synced or sent. When the storage cannot be used (privacy settings, file
// opened in a mode without storage), `available` is false and the editor
// works with opening / exporting files only.
//
// The draft is the canonical file text (format version 1) written with
// allowEmptyElements, so an empty layout can be kept and restored, but it is
// still refused when exporting.

import { parseLayout, writeLayout } from '../format/layout-format.js';

export const DRAFT_KEY = 'ofg-custom-layout-editor.draft.v1';
const PROBE_KEY = 'ofg-custom-layout-editor.probe';

const decoder = new TextDecoder();
const encoder = new TextEncoder();

/**
 * @param {() => Storage} getStorage returns the storage (may throw)
 * @param {() => Date} [now]
 */
export function createDraftStore(getStorage, now = () => new Date()) {
  let storage = null;
  try {
    storage = getStorage();
    if (!storage) throw new Error('no storage');
    storage.setItem(PROBE_KEY, '1');
    storage.removeItem(PROBE_KEY);
  } catch {
    storage = null;
  }

  return {
    available: storage !== null,

    /** @returns {{ok: boolean, savedAt?: string, error?: object}} */
    save(layout) {
      if (!storage) return { ok: false, error: { code: 'DRAFT_UNAVAILABLE' } };
      const written = writeLayout(layout, { allowEmptyElements: true });
      if (!written.ok) return { ok: false, error: written.error };
      const savedAt = now().toISOString();
      try {
        storage.setItem(DRAFT_KEY, JSON.stringify({ version: 1, savedAt, layout: decoder.decode(written.bytes) }));
      } catch {
        return { ok: false, error: { code: 'DRAFT_UNAVAILABLE' } };
      }
      return { ok: true, savedAt };
    },

    /**
     * @returns {null | {ok: true, layout: object, savedAt: string} | {ok: false, error: object}}
     *   null when there is no draft
     */
    load() {
      if (!storage) return null;
      let text;
      try {
        text = storage.getItem(DRAFT_KEY);
      } catch {
        return null;
      }
      if (text === null) return null;
      let record;
      try {
        record = JSON.parse(text);
      } catch {
        return { ok: false, error: { code: 'DRAFT_BROKEN' } };
      }
      if (!record || record.version !== 1 || typeof record.layout !== 'string') {
        return { ok: false, error: { code: 'DRAFT_BROKEN' } };
      }
      const parsed = parseLayout(encoder.encode(record.layout), { allowEmptyElements: true });
      if (!parsed.ok) return { ok: false, error: parsed.error };
      return { ok: true, layout: parsed.layout, savedAt: typeof record.savedAt === 'string' ? record.savedAt : '' };
    },

    clear() {
      if (!storage) return;
      try {
        storage.removeItem(DRAFT_KEY);
      } catch {
        // nothing else to do
      }
    },
  };
}
