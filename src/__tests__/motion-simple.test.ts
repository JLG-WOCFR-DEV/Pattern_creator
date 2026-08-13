import { describe, expect, it } from 'vitest';
import type { MotionConfig } from '../generator/types.js';
import { loopModeForKeepMoving } from '../app/panels/motion-simple.js';

const motion: MotionConfig = {
  seed: 'motion-test',
  placement: 'reveal',
  reveal: { recipe: 'cell-fill', fillMode: 'clip', intensity: 0.65 },
  loop: { mode: 'none', intensity: 0.4, durationMs: 4000 },
  transition: { mode: 'grid-reseed' },
};

describe('motion simple controls', () => {
  it('starts a calm default loop when Keep moving is enabled from rest', () => {
    expect(loopModeForKeepMoving(motion, true)).toBe('drift');
  });

  it('preserves the chosen loop and stops deterministically', () => {
    const rotating = { ...motion, loop: { ...motion.loop, mode: 'rotate' as const } };
    expect(loopModeForKeepMoving(rotating, true)).toBe('rotate');
    expect(loopModeForKeepMoving(rotating, false)).toBe('none');
  });
});
