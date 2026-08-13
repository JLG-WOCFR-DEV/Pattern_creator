import { describe, it, expect } from 'vitest';
import { createRng, rngPick } from '../generator/prng.js';

describe('createRng', () => {
  it('produces deterministic sequence from same seed', () => {
    const a = createRng('test-1');
    const b = createRng('test-1');
    for (let i = 0; i < 10; i++) {
      expect(a()).toBe(b());
    }
  });

  it('produces different sequence from different seed', () => {
    const a = createRng('test-1');
    const b = createRng('test-2');
    const seqA = Array.from({ length: 5 }, () => a());
    const seqB = Array.from({ length: 5 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });

  it('returns values between 0 and 1', () => {
    const rng = createRng('range-test');
    for (let i = 0; i < 100; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('rngPick', () => {
  it('returns an element from the array', () => {
    const arr = ['a', 'b', 'c'];
    const rng = createRng('pick-test');
    const picked = rngPick(rng, arr);
    expect(arr).toContain(picked);
  });

  it('returns undefined for empty array', () => {
    const rng = createRng('empty');
    expect(rngPick(rng, [])).toBeUndefined();
  });
});
