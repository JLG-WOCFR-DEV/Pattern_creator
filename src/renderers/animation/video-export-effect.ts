import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import {
  VideoExportCapabilityError,
  VideoExportEncodingError,
  VideoExportRenderError,
  type VideoExportError,
  type VideoExportFormat,
} from './video-export-errors.js';
import { throwIfAborted } from './video-export.js';
import type { VideoExportOptions, VideoExportPhase } from './video-export-types.js';

export const videoCheckpoint = (signal?: AbortSignal) =>
  Effect.suspend(() => (signal?.aborted ? Effect.interrupt : Effect.void));

export function videoPhase(options: VideoExportOptions, phase: VideoExportPhase) {
  return Effect.sync(() => options.onPhase?.(phase)).pipe(Effect.andThen(videoCheckpoint(options.signal)));
}

export function videoProgress(options: VideoExportOptions, progress: number) {
  return videoCheckpoint(options.signal).pipe(Effect.andThen(Effect.sync(() => options.onProgress?.(progress))));
}

export function videoCanvas(
  format: VideoExportFormat,
  width: number,
  height: number,
  settings?: CanvasRenderingContext2DSettings,
) {
  return Effect.gen(function* () {
    const canvas = yield* Effect.acquireRelease(
      Effect.try({
        try: () => document.createElement('canvas'),
        catch: (cause) => new VideoExportCapabilityError(format, 'Canvas is unavailable.', cause),
      }),
      (ownedCanvas) =>
        Effect.sync(() => {
          ownedCanvas.width = 0;
          ownedCanvas.height = 0;
        }),
    );
    return yield* Effect.try({
      try: () => {
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d', settings);
        if (!context) throw new Error('Canvas is unavailable.');
        return { canvas, context };
      },
      catch: (cause) => new VideoExportCapabilityError(format, 'Canvas is unavailable.', cause),
    });
  });
}

/** A frame stays owned until drawing/encoding finishes, including decode failure or interruption. */
export function withVideoImage<A, E, R>(
  format: VideoExportFormat,
  frame: number,
  svg: string,
  use: (image: HTMLImageElement) => Effect.Effect<A, E, R>,
): Effect.Effect<A, E | VideoExportRenderError, R> {
  return Effect.acquireUseRelease(
    Effect.try({ try: () => new Image(), catch: (cause) => new VideoExportRenderError(format, frame, 'image', cause) }),
    (image) =>
      Effect.gen(function* () {
        yield* Effect.tryPromise({
          try: async () => {
            image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
            await image.decode();
          },
          catch: (cause) => new VideoExportRenderError(format, frame, 'image', cause),
        });
        return yield* use(image);
      }),
    (image) =>
      Effect.sync(() => {
        image.src = '';
      }),
  );
}

/** Promise boundary preserves typed failures; interruption remains the UI's AbortError contract. */
export async function runVideoEffect(
  format: VideoExportFormat,
  program: Effect.Effect<Blob, VideoExportError>,
  signal?: AbortSignal,
): Promise<Blob> {
  throwIfAborted(signal);
  let result: Result.Result<Blob, VideoExportError>;
  try {
    result = await Effect.runPromise(Effect.result(program), { signal });
  } catch (cause) {
    throwIfAborted(signal);
    throw new VideoExportEncodingError(format, 'setup', cause);
  }
  throwIfAborted(signal);
  if (Result.isFailure(result)) throw result.failure;
  return result.success;
}
