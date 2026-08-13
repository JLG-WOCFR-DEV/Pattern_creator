import { useCallback, useEffect, useRef, useState } from 'react';
import { createAnimationTimeline } from '../../renderers/animation/timeline.js';
import { useReducedMotion } from './useReducedMotion.js';

const COMPARISON_DURATION_MS = 3_200;
const FRAME_INTERVAL_MS = 1000 / 12;

export function useComparisonTimeline() {
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const animationFrameRef = useRef(0);
  const startTimeRef = useRef(0);
  const lastFrameRef = useRef(0);
  const progressRef = useRef(progress);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    if (!playing || reducedMotion) {
      cancelAnimationFrame(animationFrameRef.current);
      return;
    }
    const timeline = createAnimationTimeline({ durationMs: COMPARISON_DURATION_MS, mode: 'loop' });
    startTimeRef.current = performance.now() - timeline.timeForProgress(progressRef.current);
    lastFrameRef.current = 0;
    const animate = (now: number) => {
      const elapsed = (now - startTimeRef.current) % COMPARISON_DURATION_MS;
      if (now - lastFrameRef.current >= FRAME_INTERVAL_MS) {
        lastFrameRef.current = now;
        setProgress(timeline.progressAt(elapsed));
      }
      animationFrameRef.current = requestAnimationFrame(animate);
    };
    animationFrameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameRef.current);
  }, [playing, reducedMotion]);

  const togglePlaying = useCallback(() => {
    if (reducedMotion) return;
    setPlaying((current) => !current);
  }, [reducedMotion]);

  const replay = useCallback(() => {
    setProgress(0);
    setPlaying(!reducedMotion);
  }, [reducedMotion]);

  const scrub = useCallback((next: number) => {
    setPlaying(false);
    setProgress(Math.max(0, Math.min(1, next)));
  }, []);

  return { playing: playing && !reducedMotion, progress, reducedMotion, replay, scrub, togglePlaying };
}
