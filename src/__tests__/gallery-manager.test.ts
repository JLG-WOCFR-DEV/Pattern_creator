import { beforeEach, describe, expect, it } from 'vitest';
import { deleteSnapshot, loadGallery, restoreSnapshot, saveSnapshot } from '../templates/gallery-manager.js';
import type { GeneratorConfig } from '../generator/types.js';
import { DEFAULT_CONFIG } from '../app/app-config.js';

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
    const saved = saveSnapshot('Hero loop', config, '<svg></svg>');
    expect(saved).not.toBeNull();
    expect(saved?.tags.length).toBeGreaterThan(0);
    expect(loadGallery()).toHaveLength(1);
    expect(loadGallery()[0]?.tags.length).toBeGreaterThan(0);

    const removed = deleteSnapshot(saved!.id);
    expect(removed?.name).toBe('Hero loop');
    expect(loadGallery()).toHaveLength(0);

    const restored = restoreSnapshot(removed!);
    expect(restored?.id).toBe(saved!.id);
    expect(loadGallery()).toHaveLength(1);
    expect(loadGallery()[0]?.name).toBe('Hero loop');
    expect(loadGallery()[0]?.tags).toEqual(saved?.tags);
  });

  it('is a no-op when restoring a snapshot that is already present', () => {
    const saved = saveSnapshot('Keep once', config, '<svg></svg>');
    expect(saved).not.toBeNull();
    restoreSnapshot(saved!);
    restoreSnapshot(saved!);
    expect(loadGallery()).toHaveLength(1);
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
    const [snap] = loadGallery();
    expect(snap?.tags.length).toBeGreaterThan(0);
  });
});
