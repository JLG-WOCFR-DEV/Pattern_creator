import { describe, it, expect } from 'vitest';
import { PATTERN_DEFINITIONS, getPatternDefinition, getAllPatternDefinitions } from '../patterns/index.js';

describe('PATTERN_DEFINITIONS', () => {
  it('has at least 21 built-in patterns', () => {
    expect(PATTERN_DEFINITIONS.length).toBeGreaterThanOrEqual(21);
  });

  it('all patterns have unique ids', () => {
    const ids = PATTERN_DEFINITIONS.map((p) => p.id);
    const unique = new Set(ids);
    expect(ids.length).toBe(unique.size);
  });

  it('all patterns have required fields', () => {
    for (const p of PATTERN_DEFINITIONS) {
      expect(p.id).toBeTruthy();
      expect(p.label).toBeTruthy();
      expect(p.category).toBeTruthy();
      expect(p.weight).toBeGreaterThanOrEqual(0);
      expect(p.allowedSpans.length).toBeGreaterThan(0);
      expect(typeof p.render).toBe('function');
    }
  });

  it('includes cell-background as first pattern', () => {
    expect(PATTERN_DEFINITIONS[0]!.id).toBe('cell-background');
  });
});

describe('getPatternDefinition', () => {
  it('finds existing pattern by id', () => {
    const p = getPatternDefinition('diagonal-split');
    expect(p).toBeDefined();
    expect(p!.label).toBe('Diagonal Split');
  });

  it('returns undefined for unknown id', () => {
    expect(getPatternDefinition('non-existent-pattern')).toBeUndefined();
  });
});

describe('getAllPatternDefinitions', () => {
  it('returns at least as many as built-in', () => {
    const all = getAllPatternDefinitions();
    expect(all.length).toBeGreaterThanOrEqual(PATTERN_DEFINITIONS.length);
  });
});
