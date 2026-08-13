import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import {
  getAnimationExportDurationMs,
  isAnimatedExportRelevant,
  renderAnimationFrames,
} from '../renderers/animation/animated-svg.js';
import { generateScene } from '../generator/generateScene.js';

describe('motion phases', () => {
  it('keeps the reveal complete while a continuous loop is playing', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.animation.mode = 'loop';
    config.motion.loop.mode = 'drift';

    const state = createAnimationState(config, 0.35);

    expect(state.progress).toBe(1);
    expect(state.loopProgress).toBe(0.35);
  });

  it('keeps the legacy reveal loop when no continuous motion is selected', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.animation.mode = 'loop';
    config.motion.loop.mode = 'none';

    const state = createAnimationState(config, 0.35);

    expect(state.progress).toBe(0.35);
    expect(state.loopProgress).toBe(0.35);
  });

  it('uses the configured loop duration and produces a closed export', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.animation.mode = 'loop';
    config.cellAnimation.enabled = false;
    config.enabledPatterns = ['diagonal-split'];
    config.motion.loop = { mode: 'breathe', intensity: 0.5, durationMs: 4250 };

    const animation = renderAnimationFrames(generateScene(config), config, { framesPerSecond: 2, maxFrames: 8 });

    expect(isAnimatedExportRelevant(config)).toBe(true);
    expect(getAnimationExportDurationMs(config)).toBe(4250);
    expect(animation.frames.at(0)?.svg).toBe(animation.frames.at(-1)?.svg);
  });
});
