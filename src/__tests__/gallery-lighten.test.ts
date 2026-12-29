import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateSceneWithPacks } from '../app/icon-pack-runtime.js';
import { applyUsagePreset, USAGE_PRESETS } from '../app/usage-presets.js';
import type { GeneratorConfig } from '../generator/types.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { captureDocument } from '../templates/document-resources.js';
import {
  deleteSnapshot,
  lightenGallery,
  loadGallery,
  restoreSnapshot,
  saveSnapshot,
} from '../templates/gallery-manager.js';
import { parseProjectFile } from '../templates/project-file.js';
import { storageUsage } from '../utils/safe-storage.js';
import fixtureFile from './fixtures/documents-1.3.0.json';

const KEY = 'pattern-creator-gallery:v1';
const RASTER = 'data:image/webp;base64,AAAA';
const MARKUP = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';

/** Same accounting and failure as a browser: a refused write keeps the previous value. */
class QuotaStorage {
  readonly values = new Map<string, string>();
  quota = Infinity;
  get length() {
    return this.values.size;
  }
  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    let used = key.length + value.length;
    for (const [other, stored] of this.values) if (other !== key) used += other.length + stored.length;
    if (used > this.quota) throw new DOMException('full', 'QuotaExceededError');
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
}

let storage: QuotaStorage;
let nextId = 0;
beforeEach(() => {
  storage = new QuotaStorage();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
});

const render = async (config: GeneratorConfig) => renderSettledExportSvg(await generateSceneWithPacks(config), config);
const thumbnail = async () => RASTER;
const renderer = { render, thumbnail };
const stored = () => JSON.parse(storage.getItem(KEY) ?? '[]') as Array<Record<string, unknown>>;

/** The entry 1.3.0 wrote: captured document, full SVG and raster thumbnail. */
async function legacyEntry(config: GeneratorConfig, patch: Record<string, unknown> = {}) {
  nextId += 1;
  return {
    id: `legacy-${nextId}`,
    name: `Legacy ${nextId}`,
    createdAt: nextId,
    config: captureDocument(config),
    svg: await render(config),
    thumb: RASTER,
    tags: ['hero'],
    ...patch,
  };
}

describe('saved creations without their SVG', () => {
  it('stores no SVG, in a form 1.3.0 still accepts', () => {
    expect(saveSnapshot('Light', DEFAULT_CONFIG, MARKUP, DEFAULT_CONFIG, undefined, RASTER)).not.toBeNull();
    expect(stored()[0]).toMatchObject({ name: 'Light', svg: '', thumb: RASTER });
  });

  it.each(USAGE_PRESETS.map((preset) => preset.id))('reopens %s with the artwork it was saved with', async (id) => {
    const { config } = applyUsagePreset({ ...DEFAULT_CONFIG, seed: 'lighten' }, id);
    const svg = await render(config);
    saveSnapshot(id, config, svg, DEFAULT_CONFIG, undefined, RASTER);
    expect((await render(loadGallery(DEFAULT_CONFIG)[0]!.config)) === svg).toBe(true);
  });

  it('lightens 1.3.0 entries without changing anything else', async () => {
    const entries = [];
    for (const document of Object.values(fixtureFile.documents)) {
      const project = parseProjectFile(document.projectFile, DEFAULT_CONFIG);
      entries.push(await legacyEntry(project.config));
    }
    storage.setItem(KEY, JSON.stringify(entries));
    expect(await lightenGallery(DEFAULT_CONFIG, renderer)).toBe(entries.length);
    expect(stored()).toEqual(JSON.parse(JSON.stringify(entries.map((entry) => ({ ...entry, svg: '' })))));
    const reopened = loadGallery(DEFAULT_CONFIG);
    const same = await Promise.all(
      entries.map(async (entry, index) => (await render(reopened[index]!.config)) === entry.svg),
    );
    expect(same).toEqual(entries.map(() => true));
  });

  it('keeps the SVG when the document no longer reproduces it or cannot be rendered', async () => {
    const changed = await legacyEntry(DEFAULT_CONFIG, { svg: MARKUP });
    storage.setItem(KEY, JSON.stringify([changed]));
    const before = storage.getItem(KEY);
    expect(await lightenGallery(DEFAULT_CONFIG, renderer)).toBe(0);
    expect(storage.getItem(KEY)).toBe(before);

    storage.setItem(KEY, JSON.stringify([await legacyEntry(DEFAULT_CONFIG)]));
    const failing = { thumbnail, render: () => Promise.reject(new Error('renderer')) };
    expect(await lightenGallery(DEFAULT_CONFIG, failing)).toBe(0);
    expect(stored()[0]!.svg).not.toBe('');
  });

  it('checks an entry that keeps its SVG only once per session', async () => {
    storage.setItem(KEY, JSON.stringify([await legacyEntry(DEFAULT_CONFIG, { svg: MARKUP })]));
    const spy = vi.fn<typeof render>(render);
    await lightenGallery(DEFAULT_CONFIG, { render: spy, thumbnail });
    await lightenGallery(DEFAULT_CONFIG, { render: spy, thumbnail });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('makes a raster thumbnail first, and keeps the SVG when it cannot', async () => {
    storage.setItem(KEY, JSON.stringify([await legacyEntry(DEFAULT_CONFIG, { thumb: MARKUP })]));
    expect(await lightenGallery(DEFAULT_CONFIG, { render, thumbnail: async (svg) => svg })).toBe(0);
    expect(stored()[0]!.svg).not.toBe('');

    storage.setItem(KEY, JSON.stringify([await legacyEntry(DEFAULT_CONFIG, { thumb: undefined })]));
    expect(await lightenGallery(DEFAULT_CONFIG, renderer)).toBe(1);
    expect(stored()[0]).toMatchObject({ svg: '', thumb: RASTER });
  });

  it('keeps creations added or deleted while entries are being checked', async () => {
    const [first, second] = [await legacyEntry(DEFAULT_CONFIG), await legacyEntry(DEFAULT_CONFIG)];
    storage.setItem(KEY, JSON.stringify([first, second]));
    let interfered = false;
    const racing = async (config: GeneratorConfig) => {
      if (!interfered) {
        interfered = true;
        deleteSnapshot(first.id, DEFAULT_CONFIG);
        saveSnapshot('Meanwhile', DEFAULT_CONFIG, MARKUP, DEFAULT_CONFIG, undefined, RASTER);
      }
      return render(config);
    };
    expect(await lightenGallery(DEFAULT_CONFIG, { render: racing, thumbnail })).toBe(1);
    expect(stored().map((entry) => entry.name)).toEqual(['Meanwhile', second.name]);
  });

  it('changes nothing when interrupted or refused by storage', async () => {
    storage.setItem(KEY, JSON.stringify([await legacyEntry(DEFAULT_CONFIG), await legacyEntry(DEFAULT_CONFIG)]));
    const before = storage.getItem(KEY);
    let calls = 0;
    // The tab closes during the second render: the promise never settles.
    const closing = (config: GeneratorConfig) => (calls++ ? new Promise<string>(() => {}) : render(config));
    void lightenGallery(DEFAULT_CONFIG, { render: closing, thumbnail });
    await vi.waitFor(() => expect(calls).toBe(2));
    expect(storage.getItem(KEY)).toBe(before);

    storage.quota = 0;
    expect(await lightenGallery(DEFAULT_CONFIG, renderer)).toBe(0);
    expect(storage.getItem(KEY)).toBe(before);
  });

  it('frees a gallery filled by 1.3.0 so new saves work again', async () => {
    storage.setItem(KEY, JSON.stringify([await legacyEntry(DEFAULT_CONFIG), await legacyEntry(DEFAULT_CONFIG)]));
    storage.quota = storageUsage() + 100;
    expect(saveSnapshot('New', DEFAULT_CONFIG, MARKUP, DEFAULT_CONFIG, undefined, RASTER)).toBeNull();
    expect(await lightenGallery(DEFAULT_CONFIG, renderer)).toBe(2);
    expect(saveSnapshot('New', DEFAULT_CONFIG, MARKUP, DEFAULT_CONFIG, undefined, RASTER)).not.toBeNull();
    expect(loadGallery(DEFAULT_CONFIG)).toHaveLength(3);
  });

  it('never drops an entry this version cannot read', () => {
    const unreadable = { id: 'future', name: 'Future', config: null, extra: 1 };
    storage.setItem(KEY, JSON.stringify([unreadable]));
    const saved = saveSnapshot('Mine', DEFAULT_CONFIG, MARKUP, DEFAULT_CONFIG, undefined, RASTER)!;
    const removed = deleteSnapshot(saved.id, DEFAULT_CONFIG)!;
    restoreSnapshot(removed, DEFAULT_CONFIG);
    expect(loadGallery(DEFAULT_CONFIG).map((item) => item.name)).toEqual(['Mine']);
    expect(stored()).toContainEqual(unreadable);
  });

  it('gives back the kept SVG when a deletion is undone', async () => {
    const entry = await legacyEntry(DEFAULT_CONFIG, { svg: MARKUP });
    storage.setItem(KEY, JSON.stringify([entry]));
    restoreSnapshot(deleteSnapshot(entry.id, DEFAULT_CONFIG)!, DEFAULT_CONFIG);
    expect(stored()[0]!.svg).toBe(MARKUP);
  });
});
