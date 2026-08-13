import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, DEFAULT_ENABLED_PATTERNS } from '../app/app-config.js';
import { applyIconMode, enabledPatternsForIconMode } from '../app/icon-mode.js';
import { ITSHOVER_IDS } from '../assets/itshover-ids.js';

describe('icon mode', () => {
  it('switches between static phosphor and animated icon sets', () => {
    const animated = applyIconMode(DEFAULT_CONFIG, 'animated', DEFAULT_ENABLED_PATTERNS);
    expect(animated.iconMode).toBe('animated');
    expect(animated.patternSet).toEqual({ pack: 'itshover', exclude: [], extra: [] });
    expect(animated.enabledPatterns).toEqual([...ITSHOVER_IDS]);

    const simple = applyIconMode(animated, 'simple', DEFAULT_ENABLED_PATTERNS);
    expect(simple.iconMode).toBe('simple');
    expect(simple.patternSet).toEqual({ pack: 'phosphor-system', exclude: [], extra: [] });
    expect(simple.enabledPatterns).toEqual([...DEFAULT_ENABLED_PATTERNS]);
  });

  it('returns the same config when the mode is already active', () => {
    expect(applyIconMode(DEFAULT_CONFIG, 'simple', DEFAULT_ENABLED_PATTERNS)).toBe(DEFAULT_CONFIG);
  });

  it('lists the enabled patterns for each mode', () => {
    expect(enabledPatternsForIconMode('simple', DEFAULT_ENABLED_PATTERNS)).toEqual([...DEFAULT_ENABLED_PATTERNS]);
    expect(enabledPatternsForIconMode('animated', DEFAULT_ENABLED_PATTERNS)).toEqual([...ITSHOVER_IDS]);
  });
});
