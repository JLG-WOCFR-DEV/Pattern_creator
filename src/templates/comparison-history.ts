import type { GeneratorConfig } from '../generator/types.js';
import { generateId } from '../utils/ids.js';
import { reportPersistFailure, safeStorageGet, safeStorageSet } from '../utils/safe-storage.js';
import { normalizeConfig } from './config-schema.js';
import { captureDocument } from './document-resources.js';

export type SavedVariant = {
  id: string;
  name: string;
  favorite: boolean;
  createdAt: number;
  config: GeneratorConfig;
  /** Recorded by Compare and never renamed. Only these rotate; histories from 1.4.0 and earlier have none. */
  auto?: true;
};
/** Ten sets of four. Each one stores a complete document, so an unbounded history fills the browser. */
export const AUTO_VARIANT_LIMIT = 40;
const STORAGE_KEY = 'pattern-creator-variants:v1';

function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .toSorted(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, ordered(item)]),
    );
  return value;
}
export function variantKey(config: GeneratorConfig): string {
  return generateId(JSON.stringify(ordered(captureDocument(config))));
}

export function loadVariantHistory(defaults: GeneratorConfig): SavedVariant[] {
  try {
    const raw: unknown = JSON.parse(safeStorageGet(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((item): SavedVariant[] => {
      if (typeof item?.id !== 'string' || typeof item?.name !== 'string') return [];
      const config = normalizeConfig(item.config, defaults);
      return config
        ? [
            {
              id: item.id,
              name: item.name.slice(0, 120),
              favorite: item.favorite === true,
              createdAt: Number.isFinite(item.createdAt) ? item.createdAt : 0,
              config,
              ...(item.auto === true ? { auto: true as const } : {}),
            },
          ]
        : [];
    });
  } catch {
    return [];
  }
}

function write(history: SavedVariant[]): boolean {
  const result = safeStorageSet(STORAGE_KEY, JSON.stringify(history));
  reportPersistFailure(result);
  return result.ok;
}

function automaticName(label: string, config: GeneratorConfig): string {
  return `${label} · ${config.seed}`;
}

/** Neither starred nor renamed: what "Clear unstarred" removes, whichever version recorded it. */
export function isDisposableVariant(record: SavedVariant): boolean {
  return !record.favorite && ['A', 'B', 'C', 'D'].some((label) => record.name === automaticName(label, record.config));
}

/**
 * Adds a compared set. Beyond `AUTO_VARIANT_LIMIT`, the oldest automatic
 * records leave; favorites, renamed records, the current set, `keep` and
 * anything recorded by an earlier version never do.
 */
export function rememberVariants(
  items: { config: GeneratorConfig; label: string }[],
  defaults: GeneratorConfig,
  keep: ReadonlySet<string> = new Set(),
): SavedVariant[] | null {
  const history = loadVariantHistory(defaults);
  const ids = new Set(history.map((item) => item.id));
  const current = new Set<string>();
  const additions = items.flatMap(({ config, label }): SavedVariant[] => {
    const id = variantKey(config);
    current.add(id);
    if (ids.has(id)) return [];
    ids.add(id);
    return [
      {
        id,
        name: automaticName(label, config),
        favorite: false,
        createdAt: Date.now(),
        config: captureDocument(config),
        auto: true,
      },
    ];
  });
  if (!additions.length) return history;
  let automatic = 0;
  const next = [...additions, ...history].filter((record) => {
    if (!record.auto || record.favorite) return true;
    automatic += 1;
    return automatic <= AUTO_VARIANT_LIMIT || current.has(record.id) || keep.has(record.id);
  });
  return write(next) ? next : null;
}

export function updateSavedVariant(
  id: string,
  patch: Partial<Pick<SavedVariant, 'name' | 'favorite'>>,
  defaults: GeneratorConfig,
): SavedVariant[] | null {
  const history = loadVariantHistory(defaults).map((item) => {
    if (item.id !== id) return item;
    const { auto, ...kept } = item;
    const name = patch.name?.trim().slice(0, 120) || item.name;
    // A renamed variant was chosen by the user: it leaves the rotation.
    return { ...kept, ...patch, name, ...(auto && name === item.name ? { auto } : {}) };
  });
  return write(history) ? history : null;
}

export function deleteSavedVariant(id: string, defaults: GeneratorConfig): SavedVariant[] | null {
  const history = loadVariantHistory(defaults).filter((item) => item.id !== id);
  return write(history) ? history : null;
}

/** Removes records in one write; also returns the earlier history so the caller can offer Undo. */
export function deleteSavedVariants(
  ids: ReadonlySet<string>,
  defaults: GeneratorConfig,
): { history: SavedVariant[]; previous: SavedVariant[] } | null {
  const previous = loadVariantHistory(defaults);
  const history = previous.filter((item) => !ids.has(item.id));
  return write(history) ? { history, previous } : null;
}

/** Puts removed records back in place, keeping whatever was recorded or changed since. */
export function restoreSavedVariants(previous: SavedVariant[], defaults: GeneratorConfig): SavedVariant[] | null {
  const now = loadVariantHistory(defaults);
  const latest = new Map(now.map((item) => [item.id, item]));
  const known = new Set(previous.map((item) => item.id));
  const next = [...now.filter((item) => !known.has(item.id)), ...previous.map((item) => latest.get(item.id) ?? item)];
  return write(next) ? next : null;
}
