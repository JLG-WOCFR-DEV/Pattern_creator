import type { GeneratorConfig } from '../generator/types.js';
import { invalidateCustomPaletteCache } from '../palettes/palette-manager.js';
import { migrate, normalizeConfig, wrapConfig } from '../templates/config-schema.js';
import { CONFIG_STORAGE_KEY } from '../templates/config-persistence.js';
import { captureDocument } from '../templates/document-resources.js';

export type StoredCollection = 'gallery' | 'templates' | 'brand-kits' | 'palettes' | 'icons' | 'variants';
export type StorageChange =
  | { kind: 'draft'; value: string | null }
  | { kind: 'collection'; collection: StoredCollection };

const COLLECTION_KEYS: Record<string, StoredCollection> = {
  'pattern-creator-gallery:v1': 'gallery',
  'pattern-creator-templates:v1': 'templates',
  'pattern-creator-brand-kits:v1': 'brand-kits',
  'pattern-creator-custom-palettes:v1': 'palettes',
  'pattern-creator-imported-icons:v1': 'icons',
  'pattern-creator-variants:v1': 'variants',
};

export const COLLECTION_LABELS: Record<StoredCollection, string> = {
  gallery: 'Saved creations',
  templates: 'Templates',
  'brand-kits': 'Brand kits',
  palettes: 'Custom palettes',
  icons: 'Imported icons',
  variants: 'Variant history',
};

/** Event other surfaces listen to, so their lists reload instead of writing a stale copy back. */
export const COLLECTION_CHANGED_EVENT = 'pattern-creator:collection-changed';

/** What another tab changed, from a `storage` event key. `null` keys (clear()) count as a draft change. */
export function classifyStorageChange(key: string | null, newValue: string | null): StorageChange | null {
  if (key === null || key === CONFIG_STORAGE_KEY) return { kind: 'draft', value: key === null ? null : newValue };
  const collection = COLLECTION_KEYS[key];
  return collection ? { kind: 'collection', collection } : null;
}

export function serializeDraft(config: GeneratorConfig): string {
  return JSON.stringify(wrapConfig(captureDocument(config)));
}

/**
 * The other tab's draft, when it differs from this tab's document. Returns
 * null when the stored value is this tab's own document, missing or unreadable.
 */
/** The stored form of a document, after the same migration and normalization a reload applies. */
function canonicalDraft(
  serialized: string,
  defaults: GeneratorConfig,
): { config: GeneratorConfig; text: string } | null {
  try {
    const migrated = migrate(JSON.parse(serialized));
    if (!migrated.ok) return null;
    const config = normalizeConfig(migrated.config, defaults);
    return config ? { config, text: serializeDraft(config) } : null;
  } catch {
    return null;
  }
}

/**
 * The other tab's draft, when it differs from this tab's document. Both sides
 * are compared after normalization, so a tab re-saving the same document
 * (key order, filled defaults) is not a conflict. Returns null when the stored
 * value is this tab's document, missing or unreadable.
 */
export function externalDraft(
  stored: string | null,
  current: GeneratorConfig,
  defaults: GeneratorConfig,
): GeneratorConfig | null {
  if (!stored) return null;
  const mine = serializeDraft(current);
  if (stored === mine) return null;
  const theirs = canonicalDraft(stored, defaults);
  if (!theirs) return null;
  const ours = canonicalDraft(mine, defaults);
  return ours && ours.text === theirs.text ? null : theirs.config;
}

/**
 * Listens for changes made by other tabs. Collection caches are invalidated
 * before listeners run, so the next read sees the other tab's data.
 */
export function subscribeExternalStorage(listener: (change: StorageChange) => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.storageArea !== null && event.storageArea !== window.localStorage) return;
    const change = classifyStorageChange(event.key, event.newValue);
    if (!change) return;
    if (change.kind === 'collection') {
      if (change.collection === 'palettes') invalidateCustomPaletteCache();
      window.dispatchEvent(new CustomEvent(COLLECTION_CHANGED_EVENT, { detail: change.collection }));
    }
    listener(change);
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
