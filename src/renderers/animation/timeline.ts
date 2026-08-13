export type AnimationTimelineMode = 'once' | 'loop';

export type AnimationTimeline = {
  durationMs: number;
  mode: AnimationTimelineMode;
  progressAt: (timeMs: number) => number;
  sample: (framesPerSecond?: number, maxFrames?: number) => AnimationTimelineFrame[];
  timeForProgress: (progress: number) => number;
};

export type AnimationTimelineFrame = {
  index: number;
  progress: number;
  timeMs: number;
};

export type AnimationTimelineOptions = {
  durationMs: number;
  mode?: AnimationTimelineMode;
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

/**
 * A deterministic animation clock. It has no dependency on requestAnimationFrame,
 * so browser previews, SVG snapshots and video exports can all ask the same
 * timeline for the state at an exact time.
 */
export function createAnimationTimeline({ durationMs, mode = 'once' }: AnimationTimelineOptions): AnimationTimeline {
  const safeDurationMs = Math.max(1, Number.isFinite(durationMs) ? durationMs : 1);

  const progressAt = (timeMs: number): number => {
    const elapsed = Math.max(0, Number.isFinite(timeMs) ? timeMs : 0);
    const normalized = clamp01(elapsed / safeDurationMs);
    if (mode === 'loop') return normalized <= 0.5 ? normalized * 2 : (1 - normalized) * 2;
    return normalized;
  };

  const timeForProgress = (progress: number): number => {
    const normalized = clamp01(progress);
    return mode === 'loop' ? normalized * safeDurationMs * 0.5 : normalized * safeDurationMs;
  };

  const sample = (framesPerSecond = 24, maxFrames = 121): AnimationTimelineFrame[] => {
    const safeFps = Math.max(1, Number.isFinite(framesPerSecond) ? framesPerSecond : 24);
    const safeMaxFrames = Math.max(2, Math.floor(Number.isFinite(maxFrames) ? maxFrames : 121));
    const requestedSegments = Math.max(1, Math.ceil((safeDurationMs / 1000) * safeFps));
    const segments = Math.min(requestedSegments, safeMaxFrames - 1);

    return Array.from({ length: segments + 1 }, (_, index) => {
      const timeMs = (index / segments) * safeDurationMs;
      return { index, progress: progressAt(timeMs), timeMs };
    });
  };

  return { durationMs: safeDurationMs, mode, progressAt, sample, timeForProgress };
}
