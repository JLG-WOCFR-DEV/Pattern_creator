import { getPixelSequenceDuration } from '../motion/pixel-sequence.js';
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny';
import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';
import { getAnimationExportDurationMs } from './animated-svg.js';
import { createAnimationState } from './animation-state.js';
import { createAnimationTimeline } from './timeline.js';
import { renderSceneToSvg } from '../svg/SvgRenderer.js';
import {
  MP4_BITRATE,
  MP4_WIDTH,
  MP4_HEIGHT,
  MP4_FPS,
  canExportMp4,
  pixelMp4DurationError,
} from './mp4-capabilities.js';
import { VideoExportCapabilityError, VideoExportEncodingError } from './video-export-errors.js';
import { loadVideoExporter } from './video-export-loader.js';
import { throwIfAborted } from './video-export.js';
import type { Mp4EncoderIO, Mp4ExportPlan } from './mp4-effect.js';
import type { VideoExportOptions } from './video-export-types.js';

export async function renderMp4Video(plan: Mp4ExportPlan, options: VideoExportOptions = {}): Promise<Blob> {
  throwIfAborted(options.signal);
  const engine = await loadVideoExporter(() => import('./mp4-effect.js'), 'mp4', options.signal);
  const io: Mp4EncoderIO = {
    prepare: async () => {
      if (!canExportMp4())
        throw new VideoExportCapabilityError('mp4', 'This browser does not provide the WebCodecs video encoder.');
      const supported = await canEncodeVideo('avc', {
        width: plan.width,
        height: plan.height,
        frameRate: plan.framesPerSecond,
      });
      if (!supported)
        throw new VideoExportCapabilityError(
          'mp4',
          'H.264 encoding is unavailable. Try Chrome or Edge with hardware acceleration enabled, or export WebM.',
        );
    },
    createOutput: () => {
      const target = new BufferTarget();
      const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
      return {
        addVideoTrack: (source, trackOptions) => {
          output.addVideoTrack(source as CanvasSource, trackOptions);
        },
        start: () => output.start(),
        finalize: async () => {
          try {
            await output.finalize();
            throwIfAborted(options.signal);
            if (!target.buffer)
              throw new VideoExportEncodingError('mp4', 'output', new Error('The MP4 encoder produced no output.'));
            return new Blob([target.buffer], { type: 'video/mp4' });
          } finally {
            target.buffer = null;
          }
        },
        cancel: async () => {
          await output.cancel();
          target.buffer = null;
        },
      };
    },
    createSource: (canvas) => new CanvasSource(canvas, { codec: 'avc', bitrate: MP4_BITRATE, keyFrameInterval: 1 }),
  };
  return engine.renderMp4Effect(plan, io, options);
}

/** Generate frames as the encoder requests them instead of retaining a full SVG sequence. */
export function renderAnimationMp4(
  scene: SceneSpec,
  config: GeneratorConfig,
  options: VideoExportOptions = {},
): Promise<Blob> {
  const durationMs = getAnimationExportDurationMs(config);
  const continuousLoop = config.animation.mode === 'loop' && config.motion.loop.mode !== 'none';
  const timeline = createAnimationTimeline({
    durationMs,
    mode: config.animation.mode === 'loop' && !continuousLoop ? 'loop' : 'once',
  });
  return renderMp4Video(
    {
      width: MP4_WIDTH,
      height: MP4_HEIGHT,
      sourceWidth: scene.canvas.width,
      sourceHeight: scene.canvas.height,
      background: scene.palette.colors.canvasBg,
      framesPerSecond: MP4_FPS,
      frameCount: Math.max(1, Math.ceil((durationMs / 1000) * MP4_FPS)),
      renderFrame: (index) =>
        renderSceneToSvg(
          scene,
          createAnimationState(config, timeline.progressAt((index / MP4_FPS) * 1000), {
            includeIndependentIconMotion: false,
          }),
          { seamless: config.seamless.enabled, seamlessMode: config.seamless.mode ?? 'gutter' },
        ),
    },
    options,
  );
}

/** Uses the pixel sequence's own clock while sharing the scoped encoder. */
export async function renderPixelMotionMp4(
  scene: SceneSpec,
  config: GeneratorConfig,
  options: VideoExportOptions = {},
): Promise<Blob> {
  throwIfAborted(options.signal);
  if (!config.pixelMotion.enabled || config.pixelMotion.groups.length === 0)
    throw new VideoExportCapabilityError('mp4', 'Create and enable a pixel composition before exporting MP4.');
  const durationMs = getPixelSequenceDuration(config.pixelMotion);
  const tooLong = pixelMp4DurationError(durationMs);
  if (tooLong) throw new VideoExportCapabilityError('mp4', tooLong);
  return renderMp4Video(
    {
      width: MP4_WIDTH,
      height: MP4_HEIGHT,
      sourceWidth: scene.canvas.width,
      sourceHeight: scene.canvas.height,
      background: scene.palette.colors.canvasBg,
      framesPerSecond: MP4_FPS,
      frameCount: Math.max(1, Math.ceil((durationMs / 1000) * MP4_FPS)),
      renderFrame: (index) =>
        renderSceneToSvg(
          scene,
          createAnimationState(config, 1, {
            includeIndependentIconMotion: false,
            revealProgress: 1,
            loopProgress: 0,
            pixelMotionTimeMs: (index / MP4_FPS) * 1000,
          }),
        ),
    },
    options,
  );
}
