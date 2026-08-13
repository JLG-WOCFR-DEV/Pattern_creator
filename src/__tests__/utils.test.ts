import { describe, it, expect } from 'vitest';
import { generateId } from '../utils/ids.js';
import { formatContrast } from '../utils/contrast.js';

describe('generateId', () => {
  it('produces deterministic id from seed', () => {
    const a = generateId('test-seed');
    const b = generateId('test-seed');
    expect(a).toBe(b);
  });

  it('produces different ids for different seeds', () => {
    const a = generateId('seed-a');
    const b = generateId('seed-b');
    expect(a).not.toBe(b);
  });

  it('produces 8-char hex string', () => {
    const id = generateId('test-seed');
    expect(id.length).toBeLessThanOrEqual(8);
    expect(id).toMatch(/^[a-z0-9]+$/u);
  });

  it('produces random id without seed', () => {
    const a = generateId();
    const b = generateId();
    expect(a).not.toBe(b);
    expect(a.length).toBe(8);
  });
});

describe('formatContrast', () => {
  it('formats ratio with 2 decimal places', () => {
    expect(formatContrast(21)).toBe('21.00:1');
    expect(formatContrast(3.5)).toBe('3.50:1');
    expect(formatContrast(0)).toBe('0.00:1');
  });
});
