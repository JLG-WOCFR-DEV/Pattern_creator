import { describe, expect, it } from 'vitest';
import { createAnimationTimeline } from '../renderers/animation/timeline.js';

describe('deterministic animation timeline', () => {
  it('maps exact times to a one-shot progress independently of a browser clock', () => {
    const timeline = createAnimationTimeline({ durationMs: 2_000 });

    expect(timeline.progressAt(-20)).toBe(0);
    expect(timeline.progressAt(500)).toBe(0.25);
    expect(timeline.progressAt(2_000)).toBe(1);
    expect(timeline.progressAt(20_000)).toBe(1);
    expect(timeline.timeForProgress(0.25)).toBe(500);
  });

  it('makes a loop return to its exact initial frame', () => {
    const timeline = createAnimationTimeline({ durationMs: 2_000, mode: 'loop' });

    expect(timeline.progressAt(0)).toBe(0);
    expect(timeline.progressAt(1_000)).toBe(1);
    expect(timeline.progressAt(2_000)).toBe(0);
    expect(timeline.sample(10).at(-1)?.progress).toBe(timeline.sample(10)[0]?.progress);
  });

  it('caps snapshot count while preserving both timeline endpoints', () => {
    const frames = createAnimationTimeline({ durationMs: 60_000 }).sample(60, 17);

    expect(frames).toHaveLength(17);
    expect(frames[0]).toMatchObject({ index: 0, progress: 0, timeMs: 0 });
    expect(frames.at(-1)).toMatchObject({ index: 16, progress: 1, timeMs: 60_000 });
  });
});
