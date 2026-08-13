import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, DEFAULT_ENABLED_PATTERNS } from '../app/app-config.js';
import { ITSHOVER_IDS } from '../assets/itshover-ids.js';
import {
  applyEnabledPatternIds,
  inferPatternSetFromEnabled,
  resolveEnabledPatterns,
  resolvePatternSet,
  togglePatternInConfig,
  togglePatternInSet,
} from '../templates/pattern-set.js';

describe('resolveEnabledPatterns', () => {
  it('matches the historical Phosphor system list for DEFAULT_CONFIG', () => {
    expect(new Set(resolveEnabledPatterns(DEFAULT_CONFIG))).toEqual(new Set(DEFAULT_ENABLED_PATTERNS));
    expect(resolvePatternSet({ pack: 'phosphor-system', exclude: [], extra: [] })).toEqual([
      ...DEFAULT_ENABLED_PATTERNS,
    ]);
  });

  it('keeps pack order and appends extras after excludes', () => {
    const ids = resolvePatternSet({
      pack: 'itshover',
      exclude: [ITSHOVER_IDS[0]!],
      extra: ['diagonal-split', ITSHOVER_IDS[1]!],
    });
    expect(ids[0]).toBe(ITSHOVER_IDS[1]);
    expect(ids.at(-1)).toBe('diagonal-split');
    expect(ids).not.toContain(ITSHOVER_IDS[0]);
    expect(ids.filter((id) => id === ITSHOVER_IDS[1]).length).toBe(1);
  });
});

describe('inferPatternSetFromEnabled', () => {
  it('reconstructs the Phosphor pack from the default 376 IDs', () => {
    expect(inferPatternSetFromEnabled(DEFAULT_ENABLED_PATTERNS)).toEqual({
      pack: 'phosphor-system',
      exclude: [],
      extra: [],
    });
  });

  it('reconstructs ItsHover from the animated list', () => {
    expect(inferPatternSetFromEnabled(ITSHOVER_IDS)).toEqual({
      pack: 'itshover',
      exclude: [],
      extra: [],
    });
  });

  it('stores a small custom list as extra, not 376 excludes', () => {
    expect(inferPatternSetFromEnabled(['diagonal-split', 'checkerboard'])).toEqual({
      pack: 'custom',
      exclude: [],
      extra: ['diagonal-split', 'checkerboard'],
    });
  });

  it('stores one Phosphor exclusion instead of 375 IDs', () => {
    const excluded = 'phosphor-bell';
    const ids = DEFAULT_ENABLED_PATTERNS.filter((id) => id !== excluded);
    expect(inferPatternSetFromEnabled(ids)).toEqual({
      pack: 'phosphor-system',
      exclude: [excluded],
      extra: [],
    });
  });
});

describe('togglePatternInSet', () => {
  it('adds and removes a pack id via exclude', () => {
    const off = togglePatternInSet({ pack: 'phosphor-system', exclude: [], extra: [] }, 'phosphor-bell');
    expect(off.exclude).toEqual(['phosphor-bell']);
    const on = togglePatternInSet(off, 'phosphor-bell');
    expect(on.exclude).toEqual([]);
  });

  it('tracks imported ids on extra', () => {
    const added = togglePatternInSet({ pack: 'phosphor-system', exclude: [], extra: [] }, 'diagonal-split');
    expect(added.extra).toEqual(['diagonal-split']);
    const removed = togglePatternInSet(added, 'diagonal-split');
    expect(removed.extra).toEqual([]);
  });
});

describe('togglePatternInConfig', () => {
  it('is undoable: toggle twice returns the original pool', () => {
    const once = togglePatternInConfig(DEFAULT_CONFIG, 'phosphor-bell');
    expect(once.enabledPatterns).not.toContain('phosphor-bell');
    expect(once.patternSet?.exclude).toEqual(['phosphor-bell']);
    const twice = togglePatternInConfig(once, 'phosphor-bell');
    expect(twice.enabledPatterns).toEqual(DEFAULT_CONFIG.enabledPatterns);
    expect(twice.patternSet).toEqual(DEFAULT_CONFIG.patternSet);
  });
});

describe('applyEnabledPatternIds', () => {
  it('clears the pool as a custom empty set', () => {
    const cleared = applyEnabledPatternIds(DEFAULT_CONFIG, []);
    expect(cleared.enabledPatterns).toEqual([]);
    expect(cleared.patternSet).toEqual({ pack: 'custom', exclude: [], extra: [] });
  });
});
