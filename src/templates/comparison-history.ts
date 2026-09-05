import type { GeneratorConfig } from '../generator/types.js';
import { generateId } from '../utils/ids.js';
import { reportPersistFailure, safeStorageGet, safeStorageSet } from '../utils/safe-storage.js';
import { normalizeConfig } from './config-schema.js';
import { captureDocument } from './document-resources.js';

export type SavedVariant = { id: string; name: string; favorite: boolean; createdAt: number; config: GeneratorConfig };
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

export function rememberVariants(
  items: { config: GeneratorConfig; label: string }[],
  defaults: GeneratorConfig,
): SavedVariant[] | null {
  const history = loadVariantHistory(defaults);
  const ids = new Set(history.map((item) => item.id));
  const additions = items.flatMap(({ config, label }): SavedVariant[] => {
    const id = variantKey(config);
    if (ids.has(id)) return [];
    ids.add(id);
    return [
      {
        id,
        name: `${label} · ${config.seed}`,
        favorite: false,
        createdAt: Date.now(),
        config: captureDocument(config),
      },
    ];
  });
  const next = [...additions, ...history];
  return !additions.length || write(next) ? next : null;
}

export function updateSavedVariant(
  id: string,
  patch: Partial<Pick<SavedVariant, 'name' | 'favorite'>>,
  defaults: GeneratorConfig,
): SavedVariant[] | null {
  const history = loadVariantHistory(defaults).map((item) =>
    item.id === id ? { ...item, ...patch, name: patch.name?.trim().slice(0, 120) || item.name } : item,
  );
  return write(history) ? history : null;
}

export function deleteSavedVariant(id: string, defaults: GeneratorConfig): SavedVariant[] | null {
  const history = loadVariantHistory(defaults).filter((item) => item.id !== id);
  return write(history) ? history : null;
}
