import * as Effect from 'effect/Effect';
import type { VideoExportOptions } from './video-export-types.js';
import {
  VideoExportCapabilityError,
  VideoExportEncodingError,
  VideoExportRenderError,
  type VideoExportError,
} from './video-export-errors.js';
import {
  runVideoEffect,
  videoCanvas,
  videoCheckpoint,
  videoPhase,
  videoProgress,
  withVideoImage,
} from './video-export-effect.js';

/** The encoder adapter owns muxing; the Effect program owns its lifetime and ordered frame submission. */
export type Mp4VideoSource = {
  add: (time: number, duration: number, options: { keyFrame: boolean }) => Promise<void>;
  close: () => void;
};
export type Mp4VideoOutput = {
  addVideoTrack: (source: Mp4VideoSource, options: { frameRate: number; maximumPacketCount: number }) => void;
  start: () => Promise<void>;
  finalize: () => Promise<Blob>;
  cancel: () => Promise<void>;
};
export type Mp4ExportPlan = {
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  background: string;
  framesPerSecond: number;
  frameCount: number;
  renderFrame: (index: number) => string;
};
export type Mp4EncoderIO = {
  prepare?: () => Promise<void>;
  createOutput: () => Mp4VideoOutput;
  createSource: (canvas: HTMLCanvasElement) => Mp4VideoSource;
};

export function createMp4Export(
  plan: Mp4ExportPlan,
  io: Mp4EncoderIO,
  options: VideoExportOptions = {},
): Effect.Effect<Blob, VideoExportError> {
  return Effect.scoped(
    Effect.gen(function* () {
      yield* videoCheckpoint(options.signal);
      yield* videoPhase(options, 'preparing');
      yield* videoProgress(options, 0);
      if (
        !Number.isInteger(plan.frameCount) ||
        plan.frameCount < 1 ||
        !Number.isFinite(plan.framesPerSecond) ||
        plan.framesPerSecond <= 0
      ) {
        return yield* Effect.fail(
          new VideoExportEncodingError('mp4', 'setup', new Error('MP4 needs frames and a positive frame rate.')),
        );
      }
      if (io.prepare)
        yield* Effect.tryPromise({
          try: io.prepare,
          catch: (cause) =>
            cause instanceof VideoExportCapabilityError
              ? cause
              : new VideoExportCapabilityError('mp4', 'Could not check H.264 encoding support. Try WebM.', cause),
        });
      const { canvas, context } = yield* videoCanvas('mp4', plan.width, plan.height);
      let finalized = false;
      let cancellation: Promise<void> | undefined;
      const cancelOutput = (output: Mp4VideoOutput) => (cancellation ??= output.cancel());
      const output = yield* Effect.acquireRelease(
        Effect.try({
          try: () => io.createOutput(),
          catch: (cause) => new VideoExportEncodingError('mp4', 'setup', cause),
        }),
        (ownedOutput) =>
          Effect.promise(async () => {
            if (!finalized) {
              try {
                await cancelOutput(ownedOutput);
              } catch {
                /* Continue releasing the canvas after an encoder failure. */
              }
            }
          }),
      );
      const source = yield* Effect.acquireRelease(
        Effect.try({
          try: () => io.createSource(canvas),
          catch: (cause) => new VideoExportEncodingError('mp4', 'setup', cause),
        }),
        (ownedSource) =>
          Effect.promise(async () => {
            if (!finalized) {
              try {
                await cancelOutput(output);
              } catch {
                /* Source still has its own cleanup. */
              }
            }
            try {
              ownedSource.close();
            } catch {
              /* Output and canvas have independent finalizers. */
            }
          }),
      );
      yield* Effect.try({
        try: () =>
          output.addVideoTrack(source, { frameRate: plan.framesPerSecond, maximumPacketCount: plan.frameCount }),
        catch: (cause) => new VideoExportEncodingError('mp4', 'setup', cause),
      });
      yield* Effect.tryPromise({
        try: () => output.start(),
        catch: (cause) => new VideoExportEncodingError('mp4', 'start', cause),
      });
      yield* videoPhase(options, 'rendering');
      for (let frame = 0; frame < plan.frameCount; frame += 1) {
        yield* videoCheckpoint(options.signal);
        const svg = yield* Effect.try({
          try: () => plan.renderFrame(frame),
          catch: (cause) => new VideoExportRenderError('mp4', frame, 'svg', cause),
        });
        yield* withVideoImage('mp4', frame, svg, (image) =>
          Effect.gen(function* () {
            yield* videoCheckpoint(options.signal);
            yield* Effect.try({
              try: () => {
                const scale = Math.min(plan.width / plan.sourceWidth, plan.height / plan.sourceHeight);
                const width = plan.sourceWidth * scale;
                const height = plan.sourceHeight * scale;
                context.fillStyle = plan.background;
                context.fillRect(0, 0, plan.width, plan.height);
                context.drawImage(image, (plan.width - width) / 2, (plan.height - height) / 2, width, height);
              },
              catch: (cause) => new VideoExportRenderError('mp4', frame, 'canvas', cause),
            });
            yield* Effect.tryPromise({
              try: () =>
                source.add(frame / plan.framesPerSecond, 1 / plan.framesPerSecond, {
                  keyFrame: frame % plan.framesPerSecond === 0,
                }),
              catch: (cause) => new VideoExportEncodingError('mp4', 'frame', cause),
            });
          }),
        );
        yield* videoProgress(options, ((frame + 1) / plan.frameCount) * 0.99);
      }
      yield* videoPhase(options, 'finalizing');
      const blob = yield* Effect.tryPromise({
        try: () => output.finalize(),
        catch: (cause) =>
          cause instanceof VideoExportEncodingError ? cause : new VideoExportEncodingError('mp4', 'finalize', cause),
      });
      yield* videoCheckpoint(options.signal);
      if (blob.type !== 'video/mp4' || blob.size === 0) {
        return yield* Effect.fail(
          new VideoExportEncodingError('mp4', 'output', new Error('The MP4 encoder produced no output.')),
        );
      }
      finalized = true;
      yield* videoProgress(options, 1);
      return blob;
    }),
  );
}

export function renderMp4Effect(
  plan: Mp4ExportPlan,
  io: Mp4EncoderIO,
  options: VideoExportOptions = {},
): Promise<Blob> {
  return runVideoEffect('mp4', createMp4Export(plan, io, options), options.signal);
}
