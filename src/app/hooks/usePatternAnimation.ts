import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { AnimationState } from '../../renderers/svg/SvgRenderer.js';
import type { GeneratorConfig, MotionLoopMode } from '../../generator/types.js';
import { createAnimationState } from '../../renderers/animation/animation-state.js';
import { createAnimationTimeline } from '../../renderers/animation/timeline.js';
import { revealRecipeForTransition } from '../../renderers/motion/recipes.js';
import type { ConfigState } from './useConfigState.js';
import { useReducedMotion } from './useReducedMotion.js';
import { synchronizeLoopMode } from '../motion-authoring.js';
import { isInstantPlacement } from '../placement.js';
import { isContinuousLoop, shouldEnableIconCssMotion } from '../playback-policy.js';
import { createRandomSeed } from '../random-seed.js';

interface PatternAnimation {
  animState: AnimationState;
  animationProgress: number;
  handlePlay: () => void;
  handleLoopModeChange: (mode: MotionLoopMode) => void;
  handleReplay: () => void;
  handleRepeat: () => void;
  handleScrub: (progress: number) => void;
  handleSlideshow: () => void;
  handleTransition: () => void;
  isPlaying: boolean;
  isRepeating: boolean;
  isSlideshow: boolean;
  setAnimationProgress: React.Dispatch<React.SetStateAction<number>>;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  /** Stop slideshow/play without changing progress — for preset / mode changes. */
  stopPlayback: () => void;
}

export function usePatternAnimation(
  config: GeneratorConfig,
  configRef: ConfigState['configRef'],
  commitConfig: ConfigState['commitConfig'],
): PatternAnimation {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSlideshow, setIsSlideshow] = useState(false);
  const [animationProgress, setAnimationProgress] = useState(1);
  const [transitionMotion, setTransitionMotion] = useState<GeneratorConfig['motion'] | null>(null);
  const isRepeating = config.animation.mode === 'loop';
  const timelineLoops = isRepeating && transitionMotion === null;
  const prefersReducedMotion = useReducedMotion();
  const animationFrameRef = useRef(0);
  const startTimeRef = useRef(0);
  const slideshowTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const revealDuration = useMemo(() => {
    const totalCells = config.grid.cols * config.grid.rows;
    return config.cellAnimation.durationMs + (totalCells - 1) * config.cellAnimation.staggerMs;
  }, [config.cellAnimation, config.grid]);
  const timeline = useMemo(() => {
    const continuousLoop = timelineLoops && config.motion.loop.mode !== 'none';
    const loopDuration = config.motion.loop.mode === 'none' ? revealDuration * 2 : config.motion.loop.durationMs;
    return createAnimationTimeline({
      durationMs: timelineLoops ? loopDuration : revealDuration,
      mode: timelineLoops && !continuousLoop ? 'loop' : 'once',
    });
  }, [config.motion.loop.durationMs, config.motion.loop.mode, revealDuration, timelineLoops]);
  const getProgress = useEffectEvent(() => animationProgress);

  useEffect(() => {
    if (!isPlaying || prefersReducedMotion) {
      cancelAnimationFrame(animationFrameRef.current);
      clearTimeout(slideshowTimerRef.current);
      return;
    }

    startTimeRef.current = performance.now() - timeline.timeForProgress(getProgress());
    const animate = () => {
      const instant = isInstantPlacement(configRef.current);
      if (instant && !timelineLoops) {
        setAnimationProgress(1);
        if (isSlideshow) {
          commitConfig({ ...configRef.current, seed: createRandomSeed() });
          slideshowTimerRef.current = setTimeout(() => {
            setAnimationProgress(1);
            startTimeRef.current = performance.now();
            animationFrameRef.current = requestAnimationFrame(animate);
          }, 800);
          return;
        }
        setIsPlaying(false);
        setTransitionMotion(null);
        return;
      }
      const elapsed = performance.now() - startTimeRef.current;
      const progress = instant ? 1 : timeline.progressAt(elapsed);
      setAnimationProgress(progress);
      if (!instant && elapsed < timeline.durationMs) {
        animationFrameRef.current = requestAnimationFrame(animate);
        return;
      }
      if (isSlideshow) {
        commitConfig({ ...configRef.current, seed: createRandomSeed() });
        slideshowTimerRef.current = setTimeout(() => {
          setAnimationProgress(isInstantPlacement(configRef.current) ? 1 : 0);
          startTimeRef.current = performance.now();
          animationFrameRef.current = requestAnimationFrame(animate);
        }, 800);
      } else if (timelineLoops) {
        startTimeRef.current = performance.now();
        animationFrameRef.current = requestAnimationFrame(animate);
      } else {
        setIsPlaying(false);
        setTransitionMotion(null);
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(animationFrameRef.current);
      clearTimeout(slideshowTimerRef.current);
    };
  }, [commitConfig, configRef, isPlaying, isSlideshow, prefersReducedMotion, timeline, timelineLoops]);

  const stopPlayback = useCallback(() => {
    setIsSlideshow(false);
    setTransitionMotion(null);
    setIsPlaying(false);
  }, []);

  const handleScrub = useCallback(
    (progress: number) => {
      // Scrub is intentional authoring — leave automated modes so UI state matches the frame.
      stopPlayback();
      if (isInstantPlacement(configRef.current)) {
        setAnimationProgress(1);
        return;
      }
      setAnimationProgress(Math.min(1, Math.max(0, progress)));
    },
    [configRef, stopPlayback],
  );

  const handlePlay = useCallback(() => {
    setTransitionMotion(null);
    if (prefersReducedMotion) {
      setIsSlideshow(false);
      setAnimationProgress(1);
      setIsPlaying(false);
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (isInstantPlacement(configRef.current)) {
      setAnimationProgress(1);
      const looping = configRef.current.motion.loop.mode !== 'none' || configRef.current.animation.mode === 'loop';
      setIsPlaying(looping);
      return;
    }
    if (animationProgress >= 1) setAnimationProgress(0);
    setIsPlaying(true);
  }, [animationProgress, configRef, isPlaying, prefersReducedMotion]);

  const handleReplay = useCallback(() => {
    setTransitionMotion(null);
    setIsSlideshow(false);
    if (prefersReducedMotion || isInstantPlacement(configRef.current)) {
      setAnimationProgress(1);
      setIsPlaying(false);
      return;
    }
    setAnimationProgress(0);
    setIsPlaying(true);
  }, [configRef, prefersReducedMotion]);

  const handleLoopModeChange = useCallback(
    (mode: MotionLoopMode) => {
      setTransitionMotion(null);
      setIsSlideshow(false);
      commitConfig(synchronizeLoopMode(configRef.current, mode));
      const instant = isInstantPlacement(configRef.current);
      setAnimationProgress(mode === 'none' || instant ? 1 : 0);
      setIsPlaying(mode !== 'none' && !prefersReducedMotion);
    },
    [commitConfig, configRef, prefersReducedMotion],
  );

  const handleRepeat = useCallback(() => {
    setTransitionMotion(null);
    setIsSlideshow(false);
    const nextIsRepeating = !isRepeating;
    commitConfig({
      ...configRef.current,
      animation: {
        ...configRef.current.animation,
        mode: nextIsRepeating ? 'loop' : 'launch',
      },
    });
    const instant = isInstantPlacement(configRef.current);
    setAnimationProgress(nextIsRepeating && !instant ? 0 : 1);
    setIsPlaying(nextIsRepeating && !prefersReducedMotion && !instant);
  }, [commitConfig, configRef, isRepeating, prefersReducedMotion]);

  const handleSlideshow = useCallback(() => {
    setTransitionMotion(null);
    if (prefersReducedMotion) {
      setIsSlideshow(false);
      setIsPlaying(false);
      setAnimationProgress(1);
      return;
    }
    if (isSlideshow) {
      setIsSlideshow(false);
      setIsPlaying(false);
      setAnimationProgress(1);
      return;
    }
    setIsSlideshow(true);
    commitConfig({
      ...configRef.current,
      animation: { ...configRef.current.animation, mode: 'launch' },
      seed: createRandomSeed(),
    });
    setAnimationProgress(isInstantPlacement(configRef.current) ? 1 : 0);
    setIsPlaying(true);
  }, [commitConfig, configRef, isSlideshow, prefersReducedMotion]);

  const handleTransition = useCallback(() => {
    // A one-shot placement transition should not inherit a background slideshow.
    setIsSlideshow(false);
    if (prefersReducedMotion || isInstantPlacement(configRef.current)) {
      setTransitionMotion(null);
      setAnimationProgress(1);
      setIsPlaying(false);
      return;
    }
    const currentMotion = configRef.current.motion;
    setTransitionMotion({
      ...currentMotion,
      reveal: {
        ...currentMotion.reveal,
        recipe: revealRecipeForTransition(currentMotion.transition.mode),
      },
      loop: { ...currentMotion.loop, mode: 'none' },
    });
    setAnimationProgress(0);
    setIsPlaying(true);
  }, [configRef, prefersReducedMotion]);

  const animState = useMemo<AnimationState>(() => {
    const continuousLoop = isContinuousLoop(config);
    const revealProgress = isInstantPlacement(config) ? 1 : animationProgress;
    const iconCssMotionEnabled = shouldEnableIconCssMotion({
      continuousLoop,
      iconMode: config.iconMode,
      isPlaying,
      isSlideshow,
      progress: revealProgress,
    });
    return createAnimationState(config, revealProgress, {
      iconCssMotionEnabled,
      motion: transitionMotion ?? undefined,
    });
  }, [animationProgress, config, isPlaying, isSlideshow, transitionMotion]);

  return {
    animState,
    animationProgress,
    handleLoopModeChange,
    handlePlay,
    handleReplay,
    handleRepeat,
    handleScrub,
    handleSlideshow,
    handleTransition,
    isPlaying: prefersReducedMotion ? false : isPlaying,
    isRepeating,
    isSlideshow: prefersReducedMotion ? false : isSlideshow,
    setAnimationProgress,
    setIsPlaying,
    stopPlayback,
  };
}
