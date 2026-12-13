import type { GeneratorConfig, MotionLoopMode, RevealMode } from '../../generator/types.js';
import { getAnimationExportDurationMs } from '../../renderers/animation/animated-svg.js';
import { createAnimationTimeline, type AnimationTimelineMode } from '../../renderers/animation/timeline.js';
import { getPixelSequenceDuration, getPixelStateTime } from '../../renderers/motion/pixel-sequence.js';
import { isInstantPlacement } from '../placement.js';

/** One vocabulary for the Motion mode: Entrance, Loop, Pixel sequence. */
export const ENTRANCE_RECIPES: ReadonlyArray<{ value: RevealMode; label: string; hint: string }> = [
  { value: 'cell-fill', label: 'Cell fill', hint: 'Cells fill one after another' },
  { value: 'racing-wipe', label: 'Racing wipe', hint: 'A fast directional wipe' },
  { value: 'scanline', label: 'Scanline', hint: 'Rows appear like a scan' },
  { value: 'terminal-boot', label: 'Terminal boot', hint: 'Blocks boot in steps' },
  { value: 'data-lock', label: 'Data lock', hint: 'Cells settle into place' },
  { value: 'glitch-snap', label: 'Glitch snap', hint: 'Short glitches, then snap' },
  { value: 'radial-burst', label: 'Radial burst', hint: 'Grows out from the centre' },
  { value: 'panel-slide', label: 'Panel slide', hint: 'Panels slide into place' },
];

export const LOOP_MODES: ReadonlyArray<{ value: MotionLoopMode; label: string; hint: string }> = [
  { value: 'none', label: 'None', hint: 'Stays still once placed' },
  { value: 'drift', label: 'Drift', hint: 'Slow sideways drift' },
  { value: 'breathe', label: 'Breathe', hint: 'Gentle scale pulse' },
  { value: 'rotate', label: 'Rotate', hint: 'Small rotation swing' },
  { value: 'parallax', label: 'Parallax', hint: 'Layers move at different depths' },
  { value: 'tile-cycle', label: 'Tile cycle', hint: 'Cells swap motifs, then return' },
  { value: 'morph', label: 'Morph', hint: 'Icons morph into another motif and back' },
];

export function hasPixelSequence(config: Pick<GeneratorConfig, 'pixelMotion'>): boolean {
  return config.pixelMotion.enabled && config.pixelMotion.groups.length > 0;
}

export function isContinuousMotion(config: Pick<GeneratorConfig, 'animation' | 'motion'>): boolean {
  return config.animation.mode === 'loop' && config.motion.loop.mode !== 'none';
}

export type MotionClip = {
  /** Same duration as the animated exports (SVG, WebM, MP4). */
  durationMs: number;
  /** Same timeline shape as the exports: `loop` plays the entrance forward, then backward. */
  mode: AnimationTimelineMode;
  /** The transport wraps around at the end instead of stopping. */
  repeats: boolean;
  kind: 'pixel' | 'continuous' | 'entrance';
};

/**
 * The clip the transport plays. It mirrors `renderAnimationFrames` and the MP4
 * encoders, so the duration and every frame shown in the preview are those of
 * the exported file.
 */
export function motionClip(config: GeneratorConfig): MotionClip {
  if (hasPixelSequence(config)) {
    return {
      durationMs: getPixelSequenceDuration(config.pixelMotion),
      mode: 'once',
      repeats: config.pixelMotion.loop,
      kind: 'pixel',
    };
  }
  const repeats = config.animation.mode === 'loop';
  const continuous = isContinuousMotion(config);
  return {
    durationMs: getAnimationExportDurationMs(config),
    mode: repeats && !continuous ? 'loop' : 'once',
    repeats,
    kind: continuous ? 'continuous' : 'entrance',
  };
}

export function formatSeconds(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)} s`;
}

export function entranceLabel(config: Pick<GeneratorConfig, 'motion'>): string {
  if (isInstantPlacement(config)) return 'No entrance';
  const recipe = ENTRANCE_RECIPES.find((item) => item.value === config.motion.reveal.recipe);
  return `${recipe?.label ?? 'Custom'} entrance`;
}

export function loopLabel(config: Pick<GeneratorConfig, 'animation' | 'motion'>): string {
  if (config.motion.loop.mode === 'none' || config.animation.mode !== 'loop') return 'no loop';
  const mode = LOOP_MODES.find((item) => item.value === config.motion.loop.mode);
  return `${mode?.label ?? 'Custom'} loop`;
}

/** The one-line description shown in Create. */
export function describeMotion(config: GeneratorConfig): string {
  const clip = motionClip(config);
  if (clip.kind === 'pixel') {
    const states = config.pixelMotion.states.length;
    return `Pixel sequence · ${states} ${states === 1 ? 'state' : 'states'} · ${formatSeconds(clip.durationMs)}`;
  }
  const repeat = clip.kind === 'entrance' && clip.repeats ? ' · repeats' : '';
  return `${entranceLabel(config)} · ${loopLabel(config)}${repeat} · ${formatSeconds(clip.durationMs)}`;
}

export type PreviewFrame = {
  /** Timeline progress at the playhead (drives loops and the reveal). */
  progress: number;
  /** How far the entrance has placed the composition. */
  revealProgress: number;
  /** Pixel sequence clock, when a sequence is active. */
  pixelTimeMs?: number;
};

/**
 * The frame the canvas shows. When nothing plays and the playhead was not
 * placed by the user, the canvas shows the placed composition, so it is never
 * empty without a reason the transport can show. Otherwise it is the export's
 * frame at the playhead time: a continuous loop is always fully placed, as in
 * the exported file.
 */
export function previewFrame(config: GeneratorConfig, playhead: number, active: boolean): PreviewFrame {
  const clip = motionClip(config);
  const timeMs = Math.min(1, Math.max(0, playhead)) * clip.durationMs;
  const progress = createAnimationTimeline(clip).progressAt(timeMs);
  if (clip.kind === 'pixel') {
    return {
      progress: active ? progress : 1,
      revealProgress: 1,
      pixelTimeMs: active ? timeMs : getPixelStateTime(config.pixelMotion, config.pixelMotion.activeStateId),
    };
  }
  if (!active) return { progress: 1, revealProgress: 1 };
  const placed = clip.kind === 'continuous' || isInstantPlacement(config);
  return { progress, revealProgress: placed ? 1 : progress };
}
