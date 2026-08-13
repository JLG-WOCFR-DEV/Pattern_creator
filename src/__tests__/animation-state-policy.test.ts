import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { isContinuousLoop, shouldEnableIconCssMotion } from '../app/playback-policy.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';

describe('animation state + playback policy integration', () => {
  it('mirrors the product icon-CSS policy into AnimationState flags', () => {
    const animated = {
      ...DEFAULT_CONFIG,
      iconMode: 'animated' as const,
    };

    const midReveal = createAnimationState(animated, 0.3, {
      iconCssMotionEnabled: shouldEnableIconCssMotion({
        continuousLoop: false,
        iconMode: 'animated',
        isPlaying: false,
        isSlideshow: false,
        progress: 0.3,
      }),
    });
    expect(midReveal.iconCssMotionEnabled).toBe(false);

    const idlePlaced = createAnimationState(animated, 1, {
      iconCssMotionEnabled: shouldEnableIconCssMotion({
        continuousLoop: false,
        iconMode: 'animated',
        isPlaying: false,
        isSlideshow: false,
        progress: 1,
      }),
    });
    expect(idlePlaced.iconCssMotionEnabled).toBe(true);

    const playingPlaced = createAnimationState(animated, 1, {
      iconCssMotionEnabled: shouldEnableIconCssMotion({
        continuousLoop: false,
        iconMode: 'animated',
        isPlaying: true,
        isSlideshow: false,
        progress: 1,
      }),
    });
    expect(playingPlaced.iconCssMotionEnabled).toBe(false);
  });

  it('forces reveal progress to 1 for continuous loops while preserving loop progress', () => {
    const looping = {
      ...DEFAULT_CONFIG,
      animation: { ...DEFAULT_CONFIG.animation, mode: 'loop' as const },
      motion: {
        ...DEFAULT_CONFIG.motion,
        loop: { ...DEFAULT_CONFIG.motion.loop, mode: 'drift' as const },
      },
    };
    expect(isContinuousLoop(looping)).toBe(true);

    const state = createAnimationState(looping, 0.42);
    expect(state.progress).toBe(1);
    expect(state.loopProgress).toBe(0.42);
  });

  it('disables independent icon motion for frame-sampled animated exports', () => {
    const animated = { ...DEFAULT_CONFIG, iconMode: 'animated' as const };
    const state = createAnimationState(animated, 1, { includeIndependentIconMotion: false });
    expect(state.iconMode).toBe('simple');
    expect(state.iconCssMotionEnabled).toBe(false);
  });
});
