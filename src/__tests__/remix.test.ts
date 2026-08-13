import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { remixConfig } from '../app/remix.js';

describe('remixConfig', () => {
  it('remix seed is deterministic for a fixed entropy and changes the seed', () => {
    const a = remixConfig(DEFAULT_CONFIG, 'seed', 'entropy-a');
    const b = remixConfig(DEFAULT_CONFIG, 'seed', 'entropy-a');
    const c = remixConfig(DEFAULT_CONFIG, 'seed', 'entropy-b');
    expect(a).toEqual(b);
    expect(a.seed).not.toBe(DEFAULT_CONFIG.seed);
    expect(a.seed).not.toBe(c.seed);
    expect(a.paletteId).toBe(DEFAULT_CONFIG.paletteId);
    expect(a.canvas).toEqual(DEFAULT_CONFIG.canvas);
  });

  it('remix density keeps values in range without mutating source', () => {
    const source = structuredClone(DEFAULT_CONFIG);
    source.density.patternDensity = 0.5;
    const before = structuredClone(source);
    const next = remixConfig(source, 'density', 'density-entropy');
    expect(source).toEqual(before);
    expect(next.density.patternDensity).toBeGreaterThanOrEqual(0);
    expect(next.density.patternDensity).toBeLessThanOrEqual(1);
    expect(next.seed).toBe(source.seed);
  });

  it('remix patterns preserves at least some patterns and may change seed', () => {
    const source = structuredClone(DEFAULT_CONFIG);
    source.enabledPatterns = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    source.patternSet = { pack: 'custom', exclude: [], extra: source.enabledPatterns };
    const next = remixConfig(source, 'patterns', 'pattern-entropy');
    expect(next.enabledPatterns.length).toBeGreaterThanOrEqual(4);
    expect(next.enabledPatterns.every((id) => source.enabledPatterns.includes(id))).toBe(true);
    expect(next.patternSet?.pack).toBe('custom');
  });

  it('remix of the default Phosphor pack stores excludes instead of 300+ IDs', () => {
    const next = remixConfig(DEFAULT_CONFIG, 'patterns', 'pattern-entropy');
    expect(next.patternSet?.pack).toBe('phosphor-system');
    expect(next.patternSet?.exclude.length ?? 0).toBeGreaterThan(0);
    expect(next.patternSet?.exclude.length ?? 0).toBeLessThan(80);
    expect(next.enabledPatterns.length).toBeGreaterThan(300);
    expect(new Set(next.enabledPatterns).size).toBe(next.enabledPatterns.length);
  });

  it('remix motion changes motion seed and recipe deterministically', () => {
    const a = remixConfig(DEFAULT_CONFIG, 'motion', 'motion-entropy');
    const b = remixConfig(DEFAULT_CONFIG, 'motion', 'motion-entropy');
    expect(a).toEqual(b);
    expect(a.motion.seed).not.toBe(DEFAULT_CONFIG.motion.seed);
    expect(a.motion.reveal.recipe).toBeTruthy();
  });
});
