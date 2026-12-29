import * as Deferred from 'effect/Deferred';
import * as Effect from 'effect/Effect';
import type { RenderedAnimation } from './animated-svg.js';
import { selectWebMCodec } from './webm.js';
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
import type { VideoExportOptions } from './video-export-types.js';

/** Matroska Cluster ID: every WebM frame lives in a cluster, and a header alone has none. */
const CLUSTER_ID = [0x1f, 0x43, 0xb6, 0x75] as const;

/** A starved encoder can stop with a valid header and no frame, which plays as an empty video. */
async function hasRecordedFrames(blob: Blob): Promise<boolean> {
  const head = new Uint8Array(await blob.slice(0, 65_536).arrayBuffer());
  return head.some((_, index) => CLUSTER_ID.every((byte, offset) => head[index + offset] === byte));
}

/** MediaRecorder supplies timestamps, so capture remains real-time. Effect owns its entire lifetime. */
export function createWebMExport(
  animation: RenderedAnimation,
  options: VideoExportOptions = {},
): Effect.Effect<Blob, VideoExportError> {
  return Effect.scoped(
    Effect.gen(function* () {
      yield* videoCheckpoint(options.signal);
      const codec = yield* Effect.try({
        try: () => selectWebMCodec(typeof MediaRecorder === 'undefined' ? undefined : MediaRecorder),
        catch: (cause) =>
          new VideoExportCapabilityError('webm', 'WebM export is not supported by this browser.', cause),
      });
      if (!codec)
        return yield* Effect.fail(
          new VideoExportCapabilityError('webm', 'WebM export is not supported by this browser.'),
        );
      if (!animation.frames.length || !Number.isFinite(animation.durationMs) || animation.durationMs <= 0) {
        return yield* Effect.fail(
          new VideoExportEncodingError('webm', 'setup', new Error('Animation needs frames and a positive duration.')),
        );
      }
      // Under load, Chrome can stop reading a GPU canvas back for a whole page: the recorder then gets no frame
      // and every retry fails too. A CPU-backed canvas does not depend on that readback.
      const { canvas, context } = yield* videoCanvas('webm', animation.width, animation.height, {
        willReadFrequently: true,
      });
      const captureFps = Math.max(1, Math.min(60, ((animation.frames.length - 1) * 1000) / animation.durationMs));
      const stream = yield* Effect.acquireRelease(
        Effect.try({
          try: () => canvas.captureStream(captureFps),
          catch: (cause) =>
            new VideoExportCapabilityError('webm', 'Canvas recording is not supported by this browser.', cause),
        }),
        (ownedStream) =>
          Effect.sync(() => {
            for (const track of ownedStream.getTracks()) {
              try {
                track.stop();
              } catch {
                /* Continue releasing other tracks. */
              }
            }
          }),
      );
      const track = stream.getVideoTracks()[0];
      if (!track)
        return yield* Effect.fail(
          new VideoExportCapabilityError('webm', 'Canvas recording did not provide a video track.'),
        );
      const recorder = yield* Effect.acquireRelease(
        Effect.try({
          try: () => new MediaRecorder(stream, { mimeType: codec.mimeType, videoBitsPerSecond: 8_000_000 }),
          catch: (cause) => new VideoExportEncodingError('webm', 'setup', cause),
        }),
        (ownedRecorder) =>
          Effect.sync(() => {
            try {
              if (ownedRecorder.state !== 'inactive') ownedRecorder.stop();
            } catch {
              /* Tracks are released by their own finalizer. */
            }
          }),
      );
      const chunks: Blob[] = [];
      const stopped = yield* Deferred.make<void, VideoExportEncodingError>();
      const failed = yield* Deferred.make<never, VideoExportEncodingError>();
      let finalizing = false;
      const data = (event: BlobEvent) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      const error = (cause: Event) => {
        const failure = new VideoExportEncodingError('webm', 'recording', cause);
        Deferred.doneUnsafe(failed, Effect.fail(failure));
        Deferred.doneUnsafe(stopped, Effect.fail(failure));
      };
      const stop = () => {
        if (finalizing) Deferred.doneUnsafe(stopped, Effect.void);
        else error(new Event('Unexpected recorder stop'));
      };
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          recorder.addEventListener('dataavailable', data);
          recorder.addEventListener('error', error);
          recorder.addEventListener('stop', stop);
        }),
        () =>
          Effect.sync(() => {
            recorder.removeEventListener('dataavailable', data);
            recorder.removeEventListener('error', error);
            recorder.removeEventListener('stop', stop);
            chunks.length = 0;
          }),
      );
      yield* videoPhase(options, 'preparing');
      yield* videoProgress(options, 0);
      const draw = (index: number, deadline?: number) =>
        withVideoImage('webm', index, animation.frames[index]!.svg, (image) =>
          Effect.gen(function* () {
            if (deadline !== undefined) yield* Effect.sleep(Math.max(0, deadline - performance.now()));
            yield* videoCheckpoint(options.signal);
            yield* Effect.try({
              try: () => {
                context.clearRect(0, 0, animation.width, animation.height);
                context.drawImage(image, 0, 0, animation.width, animation.height);
                if (index > 0 && 'requestFrame' in track && typeof track.requestFrame === 'function')
                  track.requestFrame();
              },
              catch: (cause) => new VideoExportRenderError('webm', index, 'canvas', cause),
            });
          }),
        );
      const record = Effect.gen(function* () {
        yield* draw(0);
        yield* Effect.try({
          try: () => recorder.start(),
          catch: (cause) => new VideoExportEncodingError('webm', 'start', cause),
        });
        yield* Effect.try({
          try: () => {
            if ('requestFrame' in track && typeof track.requestFrame === 'function') track.requestFrame();
          },
          catch: (cause) => new VideoExportRenderError('webm', 0, 'canvas', cause),
        });
        yield* videoPhase(options, 'rendering');
        const startedAt = performance.now();
        for (let index = 1; index < animation.frames.length; index += 1) {
          yield* draw(index, startedAt + (index / animation.frames.length) * animation.durationMs);
          yield* videoProgress(options, (index / animation.frames.length) * 0.99);
        }
        yield* Effect.sleep(Math.max(0, startedAt + animation.durationMs - performance.now()));
        yield* videoPhase(options, 'finalizing');
        finalizing = true;
        yield* Effect.try({
          try: () => recorder.stop(),
          catch: (cause) => new VideoExportEncodingError('webm', 'finalize', cause),
        });
        yield* Deferred.await(stopped);
        const blob = yield* Effect.try({
          try: () => {
            if (chunks.length === 0) throw new Error('The browser produced an empty WebM recording.');
            return new Blob(chunks, { type: codec.mimeType });
          },
          catch: (cause) => new VideoExportEncodingError('webm', 'output', cause),
        });
        yield* Effect.tryPromise({
          try: async () => {
            if (!(await hasRecordedFrames(blob)))
              throw new Error('The browser recorded no frames. Close other heavy tabs and try again.');
          },
          catch: (cause) => new VideoExportEncodingError('webm', 'output', cause),
        });
        yield* videoProgress(options, 1);
        return blob;
      });
      return yield* Effect.raceFirst(record, Deferred.await(failed));
    }),
  );
}

export function recordAnimationWebMEffect(
  animation: RenderedAnimation,
  options: VideoExportOptions = {},
): Promise<Blob> {
  return runVideoEffect('webm', createWebMExport(animation, options), options.signal);
}
