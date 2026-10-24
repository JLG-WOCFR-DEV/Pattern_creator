import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import type { GeneratorConfig, SceneSpec } from '../generator/types.js';
import { generateSceneWithPacks } from '../app/icon-pack-runtime.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { isRasterBlob, type RasterMimeType } from './raster.js';
import {
  StudioRasterDownloadError,
  StudioRasterEncodingError,
  StudioRasterPreparationError,
  StudioRasterRenderError,
  type StudioRasterExportError,
} from './studio-raster-errors.js';
import type {
  CompletedStudioRasterExport,
  StudioRasterExportOptions,
  StudioRasterExportResult,
  StudioRasterPhase,
} from './studio-raster.js';

export type StudioRasterExportIO = {
  generateScene: (config: GeneratorConfig) => Promise<SceneSpec>;
  renderSvg: (scene: SceneSpec, config: GeneratorConfig) => string;
};
const browserIO: StudioRasterExportIO = { generateScene: generateSceneWithPacks, renderSvg: renderSettledExportSvg };

export function createStudioRasterExport(
  config: GeneratorConfig,
  filename: string,
  options: StudioRasterExportOptions,
  io: StudioRasterExportIO = browserIO,
): Effect.Effect<CompletedStudioRasterExport, StudioRasterExportError> {
  const { format, signal } = options;
  const scale = options.scale ?? 1;
  const checkpoint = Effect.suspend(() => (signal?.aborted ? Effect.interrupt : Effect.void));
  const phase = (value: StudioRasterPhase) =>
    checkpoint.pipe(Effect.andThen(Effect.sync(() => options.onPhase?.(value))), Effect.andThen(checkpoint));
  return Effect.scoped(
    Effect.gen(function* () {
      yield* phase('preparing');
      if (!Number.isFinite(scale) || scale <= 0)
        return yield* Effect.fail(
          new StudioRasterPreparationError(format, 'settings', new Error('Image scale must be positive and finite.')),
        );
      const scene = yield* Effect.tryPromise({
        try: () => io.generateScene(config),
        catch: (cause) => new StudioRasterPreparationError(format, 'scene', cause),
      });
      const svg = yield* Effect.try({
        try: () => io.renderSvg(scene, config),
        catch: (cause) => new StudioRasterPreparationError(format, 'svg', cause),
      });
      const blob = yield* createStudioRasterImage(svg, options);
      yield* phase('downloading');
      yield* downloadStudioRaster(blob, filename, signal);
      return { status: 'completed', filename };
    }),
  );
}

export function createStudioRasterImage(
  svg: string,
  options: StudioRasterExportOptions,
): Effect.Effect<Blob, StudioRasterRenderError | StudioRasterEncodingError> {
  const { format, signal } = options;
  const scale = options.scale ?? 1;
  const mimeType: RasterMimeType = `image/${format}`;
  const checkpoint = Effect.suspend(() => (signal?.aborted ? Effect.interrupt : Effect.void));
  const phase = (value: StudioRasterPhase) =>
    checkpoint.pipe(Effect.andThen(Effect.sync(() => options.onPhase?.(value))), Effect.andThen(checkpoint));
  return Effect.scoped(
    Effect.gen(function* () {
      yield* phase('rendering');
      const image = yield* Effect.acquireRelease(
        Effect.try({ try: () => new Image(), catch: (cause) => new StudioRasterRenderError(format, 'image', cause) }),
        (ownedImage) => Effect.sync(() => ownedImage.removeAttribute('src')),
      );
      yield* Effect.tryPromise({
        try: async () => {
          image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
          await image.decode();
        },
        catch: (cause) => new StudioRasterRenderError(format, 'image', cause),
      });
      const canvas = yield* Effect.acquireRelease(
        Effect.try({
          try: () => document.createElement('canvas'),
          catch: (cause) => new StudioRasterRenderError(format, 'canvas', cause),
        }),
        (ownedCanvas) =>
          Effect.sync(() => {
            ownedCanvas.width = 0;
            ownedCanvas.height = 0;
          }),
      );
      yield* Effect.try({
        try: () => {
          const width = Math.round(image.naturalWidth * scale);
          const height = Math.round(image.naturalHeight * scale);
          if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1)
            throw new Error('The image has no renderable size.');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Canvas is unavailable.');
          context.drawImage(image, 0, 0, width, height);
        },
        catch: (cause) => new StudioRasterRenderError(format, 'canvas', cause),
      });
      yield* phase('encoding');
      const blob = yield* Effect.callback<Blob, StudioRasterEncodingError>((resume) => {
        let active = true;
        try {
          canvas.toBlob(
            (value) => {
              if (!active) return;
              const actualMimeType = value?.type ?? null;
              resume(
                isRasterBlob(value, mimeType)
                  ? Effect.succeed(value)
                  : Effect.fail(new StudioRasterEncodingError(format, actualMimeType)),
              );
            },
            mimeType,
            format === 'webp' ? 0.92 : undefined,
          );
        } catch (cause) {
          resume(Effect.fail(new StudioRasterEncodingError(format, null, cause)));
        }
        return Effect.sync(() => {
          active = false;
        });
      });
      return blob;
    }),
  );
}

function triggerRasterDownload(blob: Blob, filename: string, signal?: AbortSignal): void {
  const url = URL.createObjectURL(blob);
  try {
    if (!signal?.aborted) {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadStudioRaster(
  blob: Blob,
  filename: string,
  signal?: AbortSignal,
): Effect.Effect<void, StudioRasterDownloadError> {
  const checkpoint = Effect.suspend(() => (signal?.aborted ? Effect.interrupt : Effect.void));
  // URL creation, click and revocation are synchronous: keep ownership in one operation.
  return checkpoint.pipe(
    Effect.andThen(
      Effect.try({
        try: () => triggerRasterDownload(blob, filename, signal),
        catch: (cause) => new StudioRasterDownloadError(filename, cause),
      }),
    ),
  );
}

export async function runStudioRasterExport(
  config: GeneratorConfig,
  filename: string,
  options: StudioRasterExportOptions,
  io: StudioRasterExportIO = browserIO,
): Promise<StudioRasterExportResult> {
  if (options.signal?.aborted) return { status: 'cancelled' };
  try {
    const result = await Effect.runPromise(Effect.result(createStudioRasterExport(config, filename, options, io)), {
      signal: options.signal,
    });
    return Result.isFailure(result) ? { status: 'failed', error: result.failure } : result.success;
  } catch (cause) {
    return options.signal?.aborted
      ? { status: 'cancelled' }
      : { status: 'failed', error: new StudioRasterPreparationError(options.format, 'unexpected', cause) };
  }
}
