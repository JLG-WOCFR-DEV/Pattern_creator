import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { createConfigEditTransaction, requiresSceneRegeneration } from '../app/config-edit-transaction.js';
import { synchronizeLoopMode } from '../app/motion-authoring.js';

describe('motion authoring commands', () => {
  it('activates playback mode atomically when a continuous loop is selected', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    const next = synchronizeLoopMode(config, 'drift');

    expect(next.animation.mode).toBe('loop');
    expect(next.motion.loop.mode).toBe('drift');
    expect(next.motion.loop.intensity).toBe(config.motion.loop.intensity);
    expect(next.motion.loop.durationMs).toBe(config.motion.loop.durationMs);
    expect(config.animation.mode).toBe('launch');
    expect(config.motion.loop.mode).toBe('none');
  });

  it('stops loop playback without changing the reveal configuration', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.animation.mode = 'loop';
    config.motion.loop.mode = 'parallax';

    const next = synchronizeLoopMode(config, 'none');

    expect(next.animation.mode).toBe('launch');
    expect(next.motion.loop.mode).toBe('none');
    expect(next.motion.reveal).toEqual(config.motion.reveal);
  });
});

describe('continuous config edit transactions', () => {
  it('keeps one immutable history baseline for an entire drag', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    const transaction = createConfigEditTransaction();

    transaction.begin(config);
    transaction.begin({ ...config, seed: 'intermediate-value' });

    expect(transaction.active).toBe(true);
    expect(transaction.complete()).toBe(config);
    expect(transaction.active).toBe(false);
    expect(transaction.complete()).toBeNull();
  });

  it('returns the baseline once when an edit is cancelled', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    const transaction = createConfigEditTransaction();

    transaction.begin(config);

    expect(transaction.cancel()).toBe(config);
    expect(transaction.cancel()).toBeNull();
  });

  it('does not regenerate scene geometry for renderer-only motion edits', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    const motionOnly = {
      ...config,
      motion: {
        ...config.motion,
        reveal: { ...config.motion.reveal, intensity: 0.9 },
      },
    };
    const geometryChange = {
      ...config,
      density: { ...config.density, patternDensity: 0.2 },
    };

    expect(requiresSceneRegeneration(config, motionOnly)).toBe(false);
    expect(requiresSceneRegeneration(config, geometryChange)).toBe(true);
  });
});
