import type { GeneratorConfig } from '../../generator/types.js';
import type { AnimationState } from '../svg/SvgRenderer.js';
import { getPixelSequenceDuration } from '../motion/pixel-sequence.js';

export function createAnimationState(
  config: GeneratorConfig,
  progress: number,
  options: {
    includeIndependentIconMotion?: boolean;
    /** When false, suppress decorative ItsHover CSS until icons finish placing. */
    iconCssMotionEnabled?: boolean;
    motion?: GeneratorConfig['motion'];
    revealProgress?: number;
    loopProgress?: number;
    pixelMotionTimeMs?: number;
  } = {},
): AnimationState {
  const motion = options.motion ?? config.motion;
  const continuousLoop = config.animation.mode === 'loop' && motion.loop.mode !== 'none';
  const revealProgress = options.revealProgress ?? (continuousLoop ? 1 : progress);
  const independentIcons = options.includeIndependentIconMotion !== false;
  const iconsPlaced = revealProgress >= 0.999;
  const iconCssMotionEnabled =
    options.iconCssMotionEnabled ?? (independentIcons && config.iconMode === 'animated' && iconsPlaced);

  return {
    progress: revealProgress,
    loopProgress: options.loopProgress ?? progress,
    cellAnimation: config.cellAnimation,
    iconMode: independentIcons ? config.iconMode : 'simple',
    animatedIconTrigger: config.animatedIconTrigger,
    animatedIconPause: config.animatedIconPause,
    iconCssMotionEnabled,
    phosphorWeight: config.phosphorWeight,
    easing: config.animation.easing,
    visualDepth: config.visualDepth,
    backgroundMaterial: config.backgroundMaterial,
    maskOverlay: config.maskOverlay,
    motion,
    pinnedCells: (config.cellEdits ?? [])
      .filter((edit) => edit.pinned)
      .map((edit) => `${edit.block.col},${edit.block.row}`),
    pixelMotionTimeMs:
      options.pixelMotionTimeMs ??
      (config.pixelMotion.enabled && progress < 0.999
        ? getPixelSequenceDuration(config.pixelMotion) * progress
        : undefined),
  };
}
