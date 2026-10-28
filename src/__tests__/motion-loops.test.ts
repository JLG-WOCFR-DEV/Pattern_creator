import { describe, expect, it } from 'vitest';
import { computeLoopMotion, type LoopMotionContext } from '../renderers/motion/loops.js';

const context: LoopMotionContext = {
  seed: 'motion-seed-01',
  block: { id: 'block-3', col: 2, row: 1 },
  layer: { id: 'main', depth: 1, parallax: 0.5 },
  rect: { x: 32, y: 24, width: 160, height: 96 },
};

const config = (mode: 'none' | 'drift' | 'breathe' | 'rotate' | 'parallax' | 'tile-cycle', intensity = 0.65) => ({
  mode,
  intensity,
  durationMs: 6_000,
});

describe('deterministic continuous motion loops', () => {
  it('returns a stable identity for none and zero intensity', () => {
    expect(computeLoopMotion(config('none'), 0.35, context)).toEqual({ transform: 'translate(0, 0)', opacity: 1 });
    expect(computeLoopMotion(config('drift', 0), 0.35, context)).toEqual({ transform: 'translate(0, 0)', opacity: 1 });
  });

  it('keeps all loop modes exactly closed at both timeline boundaries', () => {
    for (const mode of ['none', 'drift', 'breathe', 'rotate', 'parallax', 'tile-cycle'] as const) {
      const start = computeLoopMotion(config(mode), 0, context);
      const end = computeLoopMotion(config(mode), 1, context);
      expect(end).toEqual(start);
      expect(start.opacity).toBeGreaterThanOrEqual(0);
      expect(start.opacity).toBeLessThanOrEqual(1);
    }
  });

  it('produces distinct, bounded motion signatures for each active mode', () => {
    const signatures = new Set(
      (['drift', 'breathe', 'rotate', 'parallax'] as const).map((mode) => {
        const result = computeLoopMotion(config(mode), 0.25, context);
        expect(result.opacity).toBeGreaterThanOrEqual(0);
        expect(result.opacity).toBeLessThanOrEqual(1);
        expect(result.transform).not.toContain('NaN');
        return `${result.transform}|${result.opacity}`;
      }),
    );
    expect(signatures.size).toBe(4);
  });

  it('is repeatable and varies only with the supplied motion context', () => {
    const first = computeLoopMotion(config('parallax'), 0.37, context);
    expect(computeLoopMotion(config('parallax'), 0.37, context)).toEqual(first);

    const otherBlock = computeLoopMotion(config('parallax'), 0.37, {
      ...context,
      block: { id: 'block-4', col: 2, row: 1 },
    });
    expect(otherBlock).not.toEqual(first);
  });

  it('clamps invalid progress and intensity without escaping safe bounds', () => {
    const result = computeLoopMotion(config('breathe', 100), Number.NaN, context);
    expect(result).toEqual(computeLoopMotion(config('breathe', 1), 0, context));

    const outOfRange = computeLoopMotion(config('breathe', 100), 0.5, context);
    expect(outOfRange.opacity).toBeGreaterThanOrEqual(0.8);
    expect(outOfRange.opacity).toBeLessThanOrEqual(1);
    expect(outOfRange.transform).not.toContain('NaN');
  });
});
