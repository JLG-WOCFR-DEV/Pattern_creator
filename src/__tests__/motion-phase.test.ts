import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { motionPhaseFocus, motionPhaseHelp, resolveMotionPhase } from '../app/motion-phase.js';

describe('motion phase IA', () => {
  it('maps progress and loop state to reveal / hold / loop', () => {
    const base = structuredClone(DEFAULT_CONFIG);
    base.animation.mode = 'none';
    base.motion.loop.mode = 'none';

    expect(resolveMotionPhase(base, 0.2)).toBe('reveal');
    expect(resolveMotionPhase(base, 1)).toBe('hold');

    base.animation.mode = 'loop';
    base.motion.loop.mode = 'breathe';
    expect(resolveMotionPhase(base, 1)).toBe('loop');
    // Continuous loop wins even mid-progress once loop mode is active.
    expect(resolveMotionPhase(base, 0.4)).toBe('loop');
  });

  it('keeps reveal vs loop copy distinct and focuses the right essentials group', () => {
    expect(motionPhaseHelp('reveal')).toMatch(/Entrance/i);
    expect(motionPhaseHelp('reveal')).not.toMatch(/continuous/i);
    expect(motionPhaseHelp('loop')).toMatch(/Continuous/i);
    expect(motionPhaseHelp('hold')).toMatch(/Keep moving/i);
    const instant = structuredClone(DEFAULT_CONFIG);
    instant.motion.placement = 'instant';
    expect(motionPhaseHelp('hold', instant)).toMatch(/Instant/i);

    expect(motionPhaseFocus('reveal')).toBe('reveal');
    expect(motionPhaseFocus('loop')).toBe('loop');
    expect(motionPhaseFocus('hold')).toBeNull();
  });
});
