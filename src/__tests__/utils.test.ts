import { describe, it, expect } from 'vitest';
import { applyColorInputValue, toColorInputValue } from '../utils/color-input.js';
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

describe('color input hex', () => {
  it('strips alpha so native color inputs stay valid', () => {
    expect(toColorInputValue('#00000026')).toBe('#000000');
    expect(toColorInputValue('#ffffff22')).toBe('#ffffff');
    expect(toColorInputValue('#0ea5e933')).toBe('#0ea5e9');
    expect(toColorInputValue('#abc')).toBe('#aabbcc');
    expect(toColorInputValue('not-a-color')).toBe('#000000');
  });

  it('keeps existing alpha when the picker returns rgb', () => {
    expect(applyColorInputValue('#ff0000', '#00000026')).toBe('#ff000026');
    expect(applyColorInputValue('#00ff00', '#00ff00')).toBe('#00ff00');
  });
});

describe('formatContrast', () => {
  it('formats ratio with 2 decimal places', () => {
    expect(formatContrast(21)).toBe('21.00:1');
    expect(formatContrast(3.5)).toBe('3.50:1');
    expect(formatContrast(0)).toBe('0.00:1');
  });
});
