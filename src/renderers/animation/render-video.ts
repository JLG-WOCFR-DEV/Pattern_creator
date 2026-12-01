import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';
import { renderAnimationFrames } from './animated-svg.js';
import { recordAnimationWebM } from './webm.js';
import { hasPixelSequence } from '../motion/pixel-sequence.js';
import { abortable, throwIfAborted } from './video-export.js';
import type { VideoExportOptions } from './video-export-types.js';

export type RenderedVideo = { blob: Blob; filename: string };
/** Scene generation stays in app/ (icon packs); renderers receive it. */
export type GenerateScene = (config: GeneratorConfig) => Promise<SceneSpec>;

/**
 * Render one video from a frozen config. Shared by the React export hook and the
 * export queue island, so both drive the same encoders, filenames and cancellation.
 */
export async function renderVideoExport(
  config: GeneratorConfig,
  format: 'mp4' | 'webm',
  options: VideoExportOptions,
  generateScene: GenerateScene,
): Promise<RenderedVideo> {
  const { signal } = options;
  const scene = await abortable(generateScene(config), signal);
  const pixelMotion = format === 'mp4' && hasPixelSequence(config.pixelMotion);
  let blob: Blob;
  if (format === 'mp4') {
    const engine = await abortable(import('./mp4.js'), signal);
    throwIfAborted(signal);
    blob = pixelMotion
      ? await engine.renderPixelMotionMp4(scene, config, options)
      : await engine.renderAnimationMp4(scene, config, options);
  } else {
    throwIfAborted(signal);
    const animation = renderAnimationFrames(scene, config, { framesPerSecond: 24, maxFrames: 121 });
    blob = await recordAnimationWebM(animation, options);
  }
  throwIfAborted(signal);
  return { blob, filename: `pattern-${config.seed}-${pixelMotion ? 'pixel-motion' : 'animated'}.${format}` };
}
