import type { GeneratorConfig } from '../generator/types.js';

/** Pure product rules for preview playback and decorative icon motion. */

export function isContinuousLoop(config: Pick<GeneratorConfig, 'animation' | 'motion'>): boolean {
  return config.animation.mode === 'loop' && config.motion.loop.mode !== 'none';
}

export function iconsArePlaced(progress: number, continuousLoop: boolean): boolean {
  return continuousLoop || progress >= 0.999;
}

/**
 * Decorative ItsHover CSS must not run while the canvas rewrites the SVG each
 * frame (play / slideshow), or while icons are still revealing into place.
 */
export function shouldEnableIconCssMotion(input: {
  iconMode: GeneratorConfig['iconMode'];
  isPlaying: boolean;
  isSlideshow: boolean;
  progress: number;
  continuousLoop: boolean;
}): boolean {
  if (input.iconMode !== 'animated') return false;
  if (input.isPlaying || input.isSlideshow) return false;
  return iconsArePlaced(input.progress, input.continuousLoop);
}

/** Scrubbing is an explicit authoring gesture — leave slideshow/transition modes. */
export function scrubShouldCancelModes(): { cancelSlideshow: true; cancelTransition: true; cancelPlaying: true } {
  return { cancelSlideshow: true, cancelTransition: true, cancelPlaying: true };
}

/**
 * Static exports (SVG/PNG/WebP/PDF) should always capture the fully placed
 * composition, never a mid-reveal scrub frame.
 */
export function staticExportProgress(): number {
  return 1;
}
