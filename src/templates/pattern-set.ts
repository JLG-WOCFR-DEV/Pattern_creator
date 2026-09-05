import { ITSHOVER_IDS } from '../assets/itshover-ids.js';
import { PHOSPHOR_SYSTEM_IDS } from '../assets/phosphor-system-ids.js';
import type { GeneratorConfig, PatternPackId, PatternSet } from '../generator/types.js';

export const PATTERN_PACK_IDS = ['phosphor-system', 'itshover', 'custom'] as const;

export const DEFAULT_PATTERN_SET: PatternSet = {
  pack: 'phosphor-system',
  exclude: [],
  extra: [],
};

export function packIdsFor(pack: PatternPackId): readonly string[] {
  if (pack === 'phosphor-system') return PHOSPHOR_SYSTEM_IDS;
  if (pack === 'itshover') return ITSHOVER_IDS;
  return [];
}

export function uniquePatternIds(ids: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of ids) {
    if (typeof id !== 'string' || !id || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

export function normalizePatternSet(value: unknown, fallback: PatternSet = DEFAULT_PATTERN_SET): PatternSet {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const pack = PATTERN_PACK_IDS.includes(source.pack as PatternPackId) ? (source.pack as PatternPackId) : fallback.pack;
  return {
    pack,
    exclude: uniquePatternIds(Array.isArray(source.exclude) ? source.exclude : fallback.exclude).slice(0, 5_000),
    extra: uniquePatternIds(Array.isArray(source.extra) ? source.extra : fallback.extra).slice(0, 5_000),
  };
}

/** Expand pack + exclude + extra into the runtime pool, pack order first. */
export function resolvePatternSet(patternSet: PatternSet): string[] {
  const excluded = new Set(patternSet.exclude);
  const fromPack = packIdsFor(patternSet.pack).filter((id) => !excluded.has(id));
  const fromPackSet = new Set(fromPack);
  const extras = uniquePatternIds(patternSet.extra).filter((id) => !excluded.has(id) && !fromPackSet.has(id));
  return [...fromPack, ...extras];
}

export function resolveEnabledPatterns(
  config: Pick<GeneratorConfig, 'enabledPatterns'> & { patternSet?: PatternSet },
): string[] {
  return config.patternSet ? resolvePatternSet(config.patternSet) : uniquePatternIds(config.enabledPatterns);
}

/**
 * Rebuild a compact patternSet from a flat ID list.
 * Prefer pack + exclude when that stores fewer IDs than the list itself.
 */
export function inferPatternSetFromEnabled(enabled: readonly string[]): PatternSet {
  const unique = uniquePatternIds(enabled);
  if (unique.length === 0) return { pack: 'custom', exclude: [], extra: [] };

  const enabledSet = new Set(unique);
  let best: PatternSet = { pack: 'custom', exclude: [], extra: unique };
  let bestCost = unique.length;

  for (const pack of ['phosphor-system', 'itshover'] as const) {
    const packIds = packIdsFor(pack);
    const packSet = new Set(packIds);
    if (!unique.some((id) => packSet.has(id))) continue;
    const exclude = packIds.filter((id) => !enabledSet.has(id));
    const extra = unique.filter((id) => !packSet.has(id));
    const cost = exclude.length + extra.length;
    if (cost < bestCost) {
      best = { pack, exclude, extra };
      bestCost = cost;
    }
  }

  return best;
}

export function applyPatternSet(config: GeneratorConfig, patternSet: PatternSet): GeneratorConfig {
  const normalized = normalizePatternSet(patternSet);
  return { ...config, patternSet: normalized, enabledPatterns: resolvePatternSet(normalized) };
}

export function applyEnabledPatternIds(config: GeneratorConfig, ids: readonly string[]): GeneratorConfig {
  return applyPatternSet(config, inferPatternSetFromEnabled(ids));
}

export function togglePatternInSet(patternSet: PatternSet, patternId: string): PatternSet {
  const normalized = normalizePatternSet(patternSet);
  if (!patternId) return normalized;
  const inPack = packIdsFor(normalized.pack).includes(patternId);
  const exclude = new Set(normalized.exclude);
  const extra = new Set(normalized.extra);
  const enabled = inPack ? !exclude.has(patternId) : extra.has(patternId);

  if (enabled) {
    if (inPack) exclude.add(patternId);
    else extra.delete(patternId);
  } else if (inPack) {
    exclude.delete(patternId);
  } else {
    extra.add(patternId);
  }

  return {
    pack: normalized.pack,
    exclude: packIdsFor(normalized.pack).filter((id) => exclude.has(id)),
    extra: uniquePatternIds([...extra]),
  };
}

export function togglePatternInConfig(config: GeneratorConfig, patternId: string): GeneratorConfig {
  const current = config.patternSet ?? inferPatternSetFromEnabled(config.enabledPatterns);
  return applyPatternSet(config, togglePatternInSet(current, patternId));
}

export function setPatternsEnabledInConfig(
  config: GeneratorConfig,
  patternIds: readonly string[],
  enabled: boolean,
): GeneratorConfig {
  const next = new Set(resolveEnabledPatterns(config));
  for (const patternId of patternIds) {
    if (enabled) next.add(patternId);
    else next.delete(patternId);
  }
  return applyEnabledPatternIds(config, [...next]);
}
