import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { retryableLazy } from '../app/components/retryable-lazy.js';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { hasRecoveryCopy, lastValidDraftProject, restoreRecoveryCopy } from '../app/recovery-actions.js';
import { classifyStorageChange, externalDraft, serializeDraft, subscribeExternalStorage } from '../app/storage-sync.js';
import {
  addCustomPalette,
  createEmptyPalette,
  loadCustomPalettes,
  resetCustomPalettes,
} from '../palettes/palette-manager.js';
import { CONFIG_RECOVERY_KEY, CONFIG_STORAGE_KEY, saveConfig } from '../templates/config-persistence.js';
import { parseProjectFile } from '../templates/project-file.js';

let storage: Map<string, string>;
const listeners = new Map<string, Set<(event: unknown) => void>>();
beforeEach(() => {
  storage = new Map();
  listeners.clear();
  const localStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  };
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('window', {
    localStorage,
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener: (type: string, listener: (event: unknown) => void) => listeners.get(type)?.delete(listener),
    dispatchEvent: (event: { type: string }) => {
      for (const listener of listeners.get(event.type) ?? []) listener(event);
      return true;
    },
  });
  vi.stubGlobal(
    'CustomEvent',
    class {
      type: string;
      init?: { detail?: unknown };
      constructor(type: string, init?: { detail?: unknown }) {
        this.type = type;
        this.init = init;
      }
    },
  );
  resetCustomPalettes();
});
afterEach(() => vi.unstubAllGlobals());

/** What another tab's write looks like to this one: the storage changes, then a `storage` event fires. */
function otherTabWrites(key: string, value: string) {
  storage.set(key, value);
  for (const listener of listeners.get('storage') ?? []) listener({ key, newValue: value, storageArea: null });
}

describe('error screen recovery actions', () => {
  it('downloads the last valid draft, or its recovery copy when the draft is corrupt', () => {
    saveConfig({ ...DEFAULT_CONFIG, seed: 'first' });
    saveConfig({ ...DEFAULT_CONFIG, seed: 'second' });
    expect(parseProjectFile(lastValidDraftProject(DEFAULT_CONFIG)!, DEFAULT_CONFIG).config.seed).toBe('second');
    storage.set(CONFIG_STORAGE_KEY, '{broken');
    expect(parseProjectFile(lastValidDraftProject(DEFAULT_CONFIG)!, DEFAULT_CONFIG).config.seed).toBe('first');
    storage.clear();
    expect(lastValidDraftProject(DEFAULT_CONFIG)).toBeNull();
  });

  it('does not rotate the recovery copy when the same draft is saved again', () => {
    saveConfig({ ...DEFAULT_CONFIG, seed: 'older' });
    saveConfig({ ...DEFAULT_CONFIG, seed: 'newer' });
    saveConfig({ ...DEFAULT_CONFIG, seed: 'newer' });
    expect(JSON.parse(storage.get(CONFIG_RECOVERY_KEY)!).config.seed).toBe('older');
  });

  it('swaps the recovery copy in without losing the current draft', () => {
    expect(hasRecoveryCopy(DEFAULT_CONFIG)).toBe(false);
    saveConfig({ ...DEFAULT_CONFIG, seed: 'older' });
    saveConfig({ ...DEFAULT_CONFIG, seed: 'newer' });
    expect(restoreRecoveryCopy(DEFAULT_CONFIG)).toBe(true);
    expect(JSON.parse(storage.get(CONFIG_STORAGE_KEY)!).config.seed).toBe('older');
    expect(JSON.parse(storage.get(CONFIG_RECOVERY_KEY)!).config.seed).toBe('newer');
  });
});

describe('changes from other tabs', () => {
  it('classifies draft and collection keys and ignores the rest', () => {
    expect(classifyStorageChange(CONFIG_STORAGE_KEY, 'x')).toEqual({ kind: 'draft', value: 'x' });
    expect(classifyStorageChange(null, null)).toEqual({ kind: 'draft', value: null });
    expect(classifyStorageChange('pattern-creator-gallery:v1', '[]')).toEqual({
      kind: 'collection',
      collection: 'gallery',
    });
    expect(classifyStorageChange(CONFIG_RECOVERY_KEY, 'x')).toBeNull();
    expect(classifyStorageChange('pattern-creator-theme', 'dark')).toBeNull();
  });

  it('reports another draft only when it differs from this document', () => {
    const mine = { ...DEFAULT_CONFIG, seed: 'mine' };
    expect(externalDraft(serializeDraft(mine), mine, DEFAULT_CONFIG)).toBeNull();
    expect(externalDraft(null, mine, DEFAULT_CONFIG)).toBeNull();
    expect(externalDraft('{broken', mine, DEFAULT_CONFIG)).toBeNull();
    const theirs = externalDraft(serializeDraft({ ...DEFAULT_CONFIG, seed: 'theirs' }), mine, DEFAULT_CONFIG);
    expect(theirs?.seed).toBe('theirs');
    // Another tab re-saving the same document in a different key order is not a conflict.
    const reordered = JSON.stringify({ config: { ...JSON.parse(serializeDraft(mine)).config }, version: 11 });
    expect(reordered).not.toBe(serializeDraft(mine));
    expect(externalDraft(reordered, mine, DEFAULT_CONFIG)).toBeNull();
    // Nor is a document this tab holds without the defaults a reload fills in.
    const sparse = { ...mine, generationLocks: undefined };
    expect(externalDraft(serializeDraft(mine), sparse, DEFAULT_CONFIG)).toBeNull();
  });

  it('keeps a palette added in another tab when this tab adds one too', () => {
    const unsubscribe = subscribeExternalStorage(() => {});
    const local = { ...createEmptyPalette(), id: 'custom-local', name: 'Local' };
    const remote = { ...createEmptyPalette(), id: 'custom-remote', name: 'Remote' };
    expect(loadCustomPalettes()).toEqual([]); // this tab caches the empty list
    otherTabWrites('pattern-creator-custom-palettes:v1', JSON.stringify([remote]));
    addCustomPalette(local);
    expect(
      JSON.parse(storage.get('pattern-creator-custom-palettes:v1')!).map((palette: { id: string }) => palette.id),
    ).toEqual(['custom-remote', 'custom-local']);
    unsubscribe();
  });

  it('tells open lists which collection changed', () => {
    const seen: unknown[] = [];
    const unsubscribe = subscribeExternalStorage((change) => seen.push(change));
    window.addEventListener('pattern-creator:collection-changed', (event) =>
      seen.push((event as { init?: { detail?: unknown } }).init?.detail),
    );
    otherTabWrites('pattern-creator-brand-kits:v1', '[]');
    expect(seen).toEqual(['brand-kits', { kind: 'collection', collection: 'brand-kits' }]);
    unsubscribe();
  });
});

const Panel = () => null;

describe('surfaces loaded after the first render', () => {
  it('downloads once, whether preloaded or opened', async () => {
    const load = vi.fn<() => Promise<typeof Panel>>(async () => Panel);
    const surface = retryableLazy(load);
    expect(surface.isLoaded()).toBe(false);
    expect(await Promise.all([surface.preload(), surface.preload()])).toEqual([true, true]);
    expect(surface.isLoaded()).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('forgets a failed preload, so that opening the surface asks again', async () => {
    const load = vi.fn<() => Promise<typeof Panel>>(async () => Panel).mockRejectedValueOnce(new Error('offline'));
    const surface = retryableLazy(load);
    expect(await surface.preload()).toBe(false);
    expect(surface.isLoaded()).toBe(false);
    expect(await surface.preload()).toBe(true);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
