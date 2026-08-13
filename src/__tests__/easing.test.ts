import { describe, it, expect } from 'vitest';
import {
  linear,
  easeOutCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutElastic,
  easeOutBounce,
  getEasing,
} from '../utils/easing.js';

describe('easing functions', () => {
  it('linear returns t unchanged', () => {
    expect(linear(0)).toBe(0);
    expect(linear(0.5)).toBe(0.5);
    expect(linear(1)).toBe(1);
  });

  it('easeOutCubic starts at 0 ends at 1', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
  });

  it('easeInOutCubic is symmetric', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(0.25)).toBeCloseTo(1 - easeInOutCubic(0.75), 5);
  });

  it('easeOutBack overshoots', () => {
    expect(easeOutBack(0)).toBeCloseTo(0);
    expect(easeOutBack(1)).toBe(1);
    expect(easeOutBack(0.8)).toBeGreaterThan(0.8);
  });

  it('easeOutElastic has overshoot and oscillation', () => {
    expect(easeOutElastic(0)).toBe(0);
    expect(easeOutElastic(1)).toBe(1);
    expect(easeOutElastic(0.5)).toBeGreaterThan(0.5);
  });

  it('easeOutBounce ends at 1', () => {
    expect(easeOutBounce(0)).toBe(0);
    expect(easeOutBounce(1)).toBe(1);
    expect(easeOutBounce(0.99)).toBeLessThan(1);
  });

  it('getEasing returns correct function', () => {
    expect(getEasing('linear')).toBe(linear);
    expect(getEasing('easeOutCubic')).toBe(easeOutCubic);
    expect(getEasing('easeOutElastic')).toBe(easeOutElastic);
    expect(getEasing('unknown' as any)).toBe(linear);
  });
});
