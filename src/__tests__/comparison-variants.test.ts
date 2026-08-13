import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { createComparisonVariants } from '../app/comparison-variants.js';

describe('comparison variants', () => {
  it('keeps appearance fixed while varying deterministic motion signatures', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    const variants = createComparisonVariants(config, 'motion');

    expect(new Set(variants.map((variant) => variant.config.seed))).toEqual(new Set([config.seed]));
    expect(new Set(variants.map((variant) => variant.config.motion.seed)).size).toBe(4);
    expect(new Set(variants.map((variant) => variant.summary)).size).toBe(4);
    expect(config).toEqual(DEFAULT_CONFIG);
  });

  it('keeps motion fixed while varying visual seeds', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    const variants = createComparisonVariants(config, 'visual');

    expect(new Set(variants.map((variant) => variant.config.seed)).size).toBe(4);
    expect(variants.every((variant) => variant.config.motion === config.motion)).toBe(true);
  });

  it('varies both axes in mixed mode and remains byte-stable', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    const first = createComparisonVariants(config, 'mixed');
    const second = createComparisonVariants(config, 'mixed');

    expect(new Set(first.map((variant) => variant.config.seed)).size).toBe(4);
    expect(new Set(first.map((variant) => variant.config.motion.seed)).size).toBe(4);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });
});
