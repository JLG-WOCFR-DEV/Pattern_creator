import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { getPixelSequenceDuration, getPixelStateTime } from '../../renderers/motion/pixel-sequence.js';
import { hasPixelSequence, motionClip, previewFrame, type MotionClip } from '../motion/motion-model.js';
import { startPlaybackLoop } from '../motion/playback-loop.js';
import { previewFrameIntervalMs, type ResolvedPerformanceMode } from '../performance-mode.js';

export type PreviewFrameListener = (animState: AnimationState) => void;

export interface PatternAnimation {
  animState: AnimationState;
  /** The clip the transport plays: same duration and timeline as the exports. */
  clip: MotionClip;
  /** Position shown by the transport, as a fraction of `clip.durationMs`. */
  playhead: number;
  /** True while the canvas shows the playhead frame rather than the placed composition. */
  positioned: boolean;
  /** Subscribe to direct preview frames emitted during live playback without React re-renders. */
  subscribeFrame: (listener: PreviewFrameListener) => () => void;
  handlePlay: () => void;
  handleRestart: () => void;
  handleLoopModeChange: (mode: MotionLoopMode) => void;
  handleReplay: () => void;
  handleRepeat: () => void;
  handleScrub: (playhead: number) => void;
  handleSelectPixelState: (stateId: string) => void;
  handleSlideshow: () => void;
  handleTransition: () => void;
  isPlaying: boolean;
  isRepeating: boolean;
  isSlideshow: boolean;
  /** Stop every playback mode and show the placed composition. */
  showSettledFrame: () => void;
  /** Stop slideshow/play without moving the playhead. */
  stopPlayback: () => void;
}

/** Nothing to animate: no pixel sequence, an instant entrance and no continuous loop. */
function isStatic(config: GeneratorConfig): boolean {
  return !hasPixelSequence(config) && isInstantPlacement(config) && !isContinuousLoop(config);
}

function revealDurationMs(config: GeneratorConfig): number {
  return config.cellAnimation.durationMs + (config.grid.cols * config.grid.rows - 1) * config.cellAnimation.staggerMs;
}

function computePatternAnimationState(params: {
  active: boolean;
  clip: MotionClip;
  config: GeneratorConfig;
  isSlideshow: boolean;
  playhead: number;
  playing: boolean;
  transitionMotion: GeneratorConfig['motion'] | null;
}): AnimationState {
  const { active, clip, config, isSlideshow, playhead, playing, transitionMotion } = params;
  if (transitionMotion) {
    const progress = createAnimationTimeline(clip).progressAt(playhead * clip.durationMs);
    return createAnimationState(config, progress, {
      iconCssMotionEnabled: false,
      motion: transitionMotion,
      revealProgress: progress,
    });
  }
  const frame = previewFrame(config, playhead, active);
  return createAnimationState(config, frame.progress, {
    iconCssMotionEnabled: shouldEnableIconCssMotion({
      continuousLoop: isContinuousLoop(config),
      iconMode: config.iconMode,
      isPlaying: playing,
      isSlideshow: playing && isSlideshow,
      progress: frame.revealProgress,
    }),
    revealProgress: frame.revealProgress,
    pixelMotionTimeMs: frame.pixelTimeMs,
  });
}

export function usePatternAnimation(
  config: GeneratorConfig,
  configRef: ConfigState['configRef'],
  commitConfig: ConfigState['commitConfig'],
  performanceMode: ResolvedPerformanceMode = 'full',
): PatternAnimation {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSlideshow, setIsSlideshow] = useState(false);
  const [playhead, setPlayhead] = useState(1);
  const [positioned, setPositioned] = useState(false);
  const [transitionMotion, setTransitionMotion] = useState<GeneratorConfig['motion'] | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const exportClip = useMemo(() => motionClip(config), [config]);
  const clip = useMemo<MotionClip>(
    () =>
      transitionMotion
        ? { durationMs: revealDurationMs(config), mode: 'once', repeats: false, kind: 'entrance' }
        : exportClip,
    [config, exportClip, transitionMotion],
  );
  const isRepeating = exportClip.repeats;
  const playheadRef = useRef(playhead);
  const frameListenersRef = useRef(new Set<PreviewFrameListener>());
  const frameIntervalMsRef = useRef(previewFrameIntervalMs(performanceMode));
  const playing = isPlaying && !prefersReducedMotion;

  useEffect(() => {
    frameIntervalMsRef.current = previewFrameIntervalMs(performanceMode);
  }, [performanceMode]);

  const setPlayheadImmediate = useCallback((next: number) => {
    playheadRef.current = next;
    setPlayhead(next);
  }, []);

  const subscribeFrame = useCallback((listener: PreviewFrameListener) => {
    frameListenersRef.current.add(listener);
    return () => {
      frameListenersRef.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    return startPlaybackLoop({
      durationMs: clip.durationMs,
      repeats: clip.repeats,
      isSlideshow,
      initialPlayhead: playheadRef.current,
      getFrameIntervalMs: () => frameIntervalMsRef.current,
      onFrame: (nextPlayhead) => {
        playheadRef.current = nextPlayhead;
        if (frameListenersRef.current.size === 0) return;
        const nextState = computePatternAnimationState({
          active: true,
          clip,
          config,
          isSlideshow,
          playhead: nextPlayhead,
          playing: true,
          transitionMotion,
        });
        for (const listener of frameListenersRef.current) {
          listener(nextState);
        }
      },
      onUiPlayhead: (nextPlayhead) => {
        setPlayhead(nextPlayhead);
      },
      onSlideshowAdvance: () => {
        const nextPlayhead = isStatic(configRef.current) ? 1 : 0;
        playheadRef.current = nextPlayhead;
        setPlayhead(nextPlayhead);
        commitConfig({ ...configRef.current, seed: createRandomSeed() });
        return nextPlayhead;
      },
      onComplete: () => {
        setIsPlaying(false);
        if (transitionMotion) {
          setTransitionMotion(null);
          setPositioned(false);
        }
      },
    });
  }, [clip, commitConfig, config, configRef, isSlideshow, playing, transitionMotion]);

  const stopPlayback = useCallback(() => {
    setPlayhead(playheadRef.current);
    setIsSlideshow(false);
    setTransitionMotion(null);
    setIsPlaying(false);
  }, []);

  const showSettledFrame = useCallback(() => {
    stopPlayback();
    setPositioned(false);
    setPlayheadImmediate(1);
  }, [setPlayheadImmediate, stopPlayback]);

  const startFromBeginning = useCallback(() => {
    setPlayheadImmediate(0);
    setPositioned(true);
    setIsPlaying(!prefersReducedMotion);
  }, [prefersReducedMotion, setPlayheadImmediate]);

  const handleScrub = useCallback(
    (next: number) => {
      // Scrubbing is authoring: leave automated modes so the UI matches the frame.
      stopPlayback();
      setPositioned(true);
      setPlayheadImmediate(Math.min(1, Math.max(0, next)));
    },
    [setPlayheadImmediate, stopPlayback],
  );

  const handlePlay = useCallback(() => {
    setTransitionMotion(null);
    setIsSlideshow(false);
    if (isPlaying) {
      setPlayhead(playheadRef.current);
      setIsPlaying(false);
      return;
    }
    if (prefersReducedMotion || isStatic(configRef.current)) {
      // Reduced motion keeps playback stopped; a static composition has nothing to play.
      if (!positioned) setPlayheadImmediate(1);
      return;
    }
    if (!positioned || playheadRef.current >= 1) setPlayheadImmediate(0);
    setPositioned(true);
    setIsPlaying(true);
  }, [configRef, isPlaying, positioned, prefersReducedMotion, setPlayheadImmediate]);

  const handleRestart = useCallback(() => {
    stopPlayback();
    if (isStatic(configRef.current)) {
      showSettledFrame();
      return;
    }
    startFromBeginning();
  }, [configRef, showSettledFrame, startFromBeginning, stopPlayback]);

  const handleReplay = useCallback(() => {
    stopPlayback();
    if (prefersReducedMotion || isStatic(configRef.current)) {
      showSettledFrame();
      return;
    }
    startFromBeginning();
  }, [configRef, prefersReducedMotion, showSettledFrame, startFromBeginning, stopPlayback]);

  const handleLoopModeChange = useCallback(
    (mode: MotionLoopMode) => {
      stopPlayback();
      const next = synchronizeLoopMode(configRef.current, mode);
      commitConfig(next);
      if (mode === 'none' || prefersReducedMotion) showSettledFrame();
      else startFromBeginning();
    },
    [commitConfig, configRef, prefersReducedMotion, showSettledFrame, startFromBeginning, stopPlayback],
  );

  const handleRepeat = useCallback(() => {
    stopPlayback();
    const current = configRef.current;
    const nextIsRepeating = !isRepeating;
    commitConfig({
      ...current,
      ...(hasPixelSequence(current)
        ? { pixelMotion: { ...current.pixelMotion, loop: nextIsRepeating } }
        : { animation: { ...current.animation, mode: nextIsRepeating ? 'loop' : 'launch' } }),
    });
    if (nextIsRepeating && !prefersReducedMotion && !isStatic(current)) startFromBeginning();
    else if (!positioned) showSettledFrame();
  }, [
    commitConfig,
    configRef,
    isRepeating,
    positioned,
    prefersReducedMotion,
    showSettledFrame,
    startFromBeginning,
    stopPlayback,
  ]);

  const handleSelectPixelState = useCallback(
    (stateId: string) => {
      stopPlayback();
      // The canvas shows the chosen state's pose; the transport shows its start time.
      setPositioned(false);
      const motion = configRef.current.pixelMotion;
      setPlayheadImmediate(getPixelStateTime(motion, stateId) / getPixelSequenceDuration(motion));
    },
    [configRef, setPlayheadImmediate, stopPlayback],
  );

  const handleSlideshow = useCallback(() => {
    setTransitionMotion(null);
    if (prefersReducedMotion || isSlideshow) {
      showSettledFrame();
      return;
    }
    setIsSlideshow(true);
    const nextConfig: GeneratorConfig = {
      ...configRef.current,
      animation: { ...configRef.current.animation, mode: 'launch' },
      seed: createRandomSeed(),
    };
    commitConfig(nextConfig);
    setPlayheadImmediate(isStatic(nextConfig) ? 1 : 0);
    setPositioned(true);
    setIsPlaying(true);
  }, [commitConfig, configRef, isSlideshow, prefersReducedMotion, setPlayheadImmediate, showSettledFrame]);

  const handleTransition = useCallback(() => {
    // A one-shot placement transition should not inherit a background slideshow.
    setIsSlideshow(false);
    if (prefersReducedMotion || (!hasPixelSequence(configRef.current) && isInstantPlacement(configRef.current))) {
      showSettledFrame();
      return;
    }
    const currentMotion = configRef.current.motion;
    setTransitionMotion({
      ...currentMotion,
      reveal: { ...currentMotion.reveal, recipe: revealRecipeForTransition(currentMotion.transition.mode) },
      loop: { ...currentMotion.loop, mode: 'none' },
    });
    setPlayheadImmediate(0);
    setPositioned(true);
    setIsPlaying(true);
  }, [configRef, prefersReducedMotion, setPlayheadImmediate, showSettledFrame]);

  const active = playing || positioned;
  const animState = useMemo<AnimationState>(
    () =>
      computePatternAnimationState({
        active,
        clip,
        config,
        isSlideshow,
        playhead,
        playing,
        transitionMotion,
      }),
    [active, clip, config, isSlideshow, playhead, playing, transitionMotion],
  );

  const shownPlayhead = active
    ? playhead
    : exportClip.kind === 'pixel'
      ? getPixelStateTime(config.pixelMotion, config.pixelMotion.activeStateId) / exportClip.durationMs
      : exportClip.kind === 'continuous'
        ? 0
        : 1;

  return {
    animState,
    clip,
    playhead: shownPlayhead,
    positioned: active,
    subscribeFrame,
    handleLoopModeChange,
    handlePlay,
    handleReplay,
    handleRestart,
    handleRepeat,
    handleScrub,
    handleSelectPixelState,
    handleSlideshow,
    handleTransition,
    isPlaying: playing,
    isRepeating,
    isSlideshow: prefersReducedMotion ? false : isSlideshow,
    showSettledFrame,
    stopPlayback,
  };
}
