import { beforeEach, describe, expect, it } from 'vitest';
import {
  compressGalleryThumb,
  deleteSnapshot,
  loadGallery,
  restoreSnapshot,
  saveSnapshot,
} from '../templates/gallery-manager.js';
import type { GeneratorConfig } from '../generator/types.js';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { wrapConfig } from '../templates/config-schema.js';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
  clear() {
    this.values.clear();
  }
}

const config = structuredClone(DEFAULT_CONFIG) as GeneratorConfig;

describe('gallery-manager', () => {
  beforeEach(() => {
    const storage = new MemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  });

  it('saves, deletes, and restores a snapshot', () => {
    const saved = saveSnapshot('Hero loop', config, '<svg></svg>', DEFAULT_CONFIG);
    expect(saved).not.toBeNull();
    expect(saved?.tags.length).toBeGreaterThan(0);
    expect(loadGallery(DEFAULT_CONFIG)).toHaveLength(1);
    expect(loadGallery(DEFAULT_CONFIG)[0]?.tags.length).toBeGreaterThan(0);

    const removed = deleteSnapshot(saved!.id, DEFAULT_CONFIG);
    expect(removed?.name).toBe('Hero loop');
    expect(loadGallery(DEFAULT_CONFIG)).toHaveLength(0);

    const restored = restoreSnapshot(removed!, DEFAULT_CONFIG);
    expect(restored?.id).toBe(saved!.id);
    expect(loadGallery(DEFAULT_CONFIG)).toHaveLength(1);
    expect(loadGallery(DEFAULT_CONFIG)[0]?.name).toBe('Hero loop');
    expect(loadGallery(DEFAULT_CONFIG)[0]?.tags).toEqual(saved?.tags);
  });

  it('is a no-op when restoring a snapshot that is already present', () => {
    const saved = saveSnapshot('Keep once', config, '<svg></svg>', DEFAULT_CONFIG);
    expect(saved).not.toBeNull();
    restoreSnapshot(saved!, DEFAULT_CONFIG);
    restoreSnapshot(saved!, DEFAULT_CONFIG);
    expect(loadGallery(DEFAULT_CONFIG)).toHaveLength(1);
  });

  it('infers tags for legacy snapshots missing tags on load', () => {
    const storage = globalThis.localStorage;
    storage.setItem(
      'pattern-creator-gallery:v1',
      JSON.stringify([
        {
          id: 'legacy-1',
          name: 'Legacy',
          createdAt: 1,
          config,
          svg: '<svg></svg>',
          thumb: '<svg></svg>',
        },
      ]),
    );
    const [snap] = loadGallery(DEFAULT_CONFIG);
    expect(snap?.tags.length).toBeGreaterThan(0);
  });

  it('normalizes a legacy snapshot without a version envelope', () => {
    const storage = globalThis.localStorage;
    const legacyConfig = { seed: 'gallery-legacy', grid: { cols: 8 } };
    storage.setItem(
      'pattern-creator-gallery:v1',
      JSON.stringify([
        {
          id: 'legacy-2',
          name: 'Unversioned',
          createdAt: 1,
          config: legacyConfig,
          svg: '<svg></svg>',
        },
      ]),
    );
    const [snap] = loadGallery(DEFAULT_CONFIG);
    expect(snap?.config.seed).toBe('gallery-legacy');
    expect(snap?.config.grid.cols).toBe(8);
    expect(snap?.config.seamless.mode).toBe(DEFAULT_CONFIG.seamless.mode);
    expect(snap?.thumb).toBeTruthy();
  });

  it('stores a compressed thumb smaller than the full scene SVG', () => {
    const bulkySvg = `<svg viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg">
      <!-- decorative comment -->
      <defs><linearGradient id="g"><stop offset="0"/></linearGradient></defs>
      ${'<rect x="0" y="0" width="10" height="10" fill="#000"/>'.repeat(80)}
    </svg>`;
    const saved = saveSnapshot('Compressed', config, bulkySvg, DEFAULT_CONFIG);
    expect(saved).not.toBeNull();
    expect(saved!.thumb.length).toBeLessThan(saved!.svg.length);
    expect(compressGalleryThumb(bulkySvg, 't').length).toBeLessThan(bulkySvg.length);
  });

  it('returns null when gallery storage is full', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => '[]',
        setItem: () => {
          const error = new Error('The quota has been exceeded.');
          error.name = 'QuotaExceededError';
          throw error;
        },
      },
    });
    expect(saveSnapshot('Full', config, '<svg></svg>', DEFAULT_CONFIG)).toBeNull();
  });

  it('normalizes an enveloped config stored on a snapshot', () => {
    const storage = globalThis.localStorage;
    storage.setItem(
      'pattern-creator-gallery:v1',
      JSON.stringify([
        {
          id: 'env-1',
          name: 'Envelope',
          createdAt: 1,
          config: wrapConfig({ ...config, seed: 'enveloped' }),
          svg: '<svg></svg>',
          thumb: '<svg></svg>',
        },
      ]),
    );
    const [snap] = loadGallery(DEFAULT_CONFIG);
    expect(snap?.config.seed).toBe('enveloped');
  });

  it('replaces executable legacy SVG and thumbnail markup before display', () => {
    globalThis.localStorage.setItem(
      'pattern-creator-gallery:v1',
      JSON.stringify([
        {
          id: 'hostile-1',
          name: 'Legacy hostile',
          createdAt: 1,
          config,
          svg: '<svg><script>alert(1)</script></svg>',
          thumb: '<svg><rect onload="alert(1)"/></svg>',
        },
      ]),
    );
    const [snap] = loadGallery(DEFAULT_CONFIG);
    expect(snap?.svg).not.toContain('<script');
    expect(snap?.thumb).not.toContain('onload');
    expect(snap?.thumb).toContain('Preview');
  });

  it('refuses to persist an unsafe SVG snapshot', () => {
    expect(saveSnapshot('Unsafe', config, '<svg><foreignObject/></svg>', DEFAULT_CONFIG)).toBeNull();
    expect(loadGallery(DEFAULT_CONFIG)).toHaveLength(0);
  });
});
