import { useCallback, useEffect, useRef, useState } from 'react';
import { createAnimationTimeline } from '../../renderers/animation/timeline.js';
import { startComparisonLoop } from '../motion/playback-loop.js';
import { comparisonFrameIntervalMs, type ResolvedPerformanceMode } from '../performance-mode.js';
import { useReducedMotion } from './useReducedMotion.js';

const COMPARISON_DURATION_MS = 3_200;

export function useComparisonTimeline(performanceMode: ResolvedPerformanceMode = 'full') {
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(progress);
  const frameIntervalMsRef = useRef(comparisonFrameIntervalMs(performanceMode));
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    frameIntervalMsRef.current = comparisonFrameIntervalMs(performanceMode);
  }, [performanceMode]);

  useEffect(() => {
    if (!playing || reducedMotion) return;
    const timeline = createAnimationTimeline({ durationMs: COMPARISON_DURATION_MS, mode: 'loop' });
    return startComparisonLoop({
      durationMs: COMPARISON_DURATION_MS,
      initialTimeMs: timeline.timeForProgress(progressRef.current),
      getFrameIntervalMs: () => frameIntervalMsRef.current,
      onTick: (elapsedMs) => {
        const nextProgress = timeline.progressAt(elapsedMs);
        progressRef.current = nextProgress;
        setProgress(nextProgress);
      },
    });
  }, [playing, reducedMotion]);

  const togglePlaying = useCallback(() => {
    if (reducedMotion) return;
    setPlaying((current) => !current);
  }, [reducedMotion]);

  const pause = useCallback(() => setPlaying(false), []);

  const replay = useCallback(() => {
    progressRef.current = 0;
    setProgress(0);
    setPlaying(!reducedMotion);
  }, [reducedMotion]);

  const scrub = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    progressRef.current = clamped;
    setPlaying(false);
    setProgress(clamped);
  }, []);

  return { playing: playing && !reducedMotion, pause, progress, reducedMotion, replay, scrub, togglePlaying };
}
