import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';
import { createAnimationState } from '../animation/animation-state.js';
import { renderSceneToSvg } from './SvgRenderer.js';
import { getPixelStateTime } from '../motion/pixel-sequence.js';

/** Static SVG/PNG/WebP/PDF always capture the fully placed composition. */
export function staticExportProgress(): number {
  return 1;
}

/** Fully placed composition for static downloads (never a mid-scrub preview frame). */
export function renderSettledExportSvg(scene: SceneSpec, config: GeneratorConfig): string {
  return renderSceneToSvg(
    scene,
    createAnimationState(config, staticExportProgress(), {
      iconCssMotionEnabled: config.iconMode === 'animated',
      pixelMotionTimeMs: config.pixelMotion.enabled
        ? getPixelStateTime(config.pixelMotion, config.pixelMotion.activeStateId)
        : undefined,
    }),
    {
      seamless: config.seamless.enabled,
      seamlessMode: config.seamless.mode ?? 'gutter',
    },
  );
}
