import { Command } from '@effect/ui';
import { Context, Effect, Layer, Queue, Result, Schema, Stream } from 'effect';
import type { GeneratorConfig } from '../generator/types.js';
import { exportBaseName } from '../app/export-names.js';
import { createStudioRasterExport, downloadStudioRaster } from '../export/studio-raster-effect.js';
import type { StudioRasterPhase } from '../export/studio-raster.js';
import { generateSceneWithPacks } from '../app/icon-pack-runtime.js';
import { renderVideoExport } from '../renderers/animation/render-video.js';
import { ExportJobFormat, ExportQueueMessage } from './model.js';

/**
 * Config snapshots frozen when React enqueues a job. The Model only holds ids:
 * a GeneratorConfig is large and has no Schema, and retry must reuse the
 * creation as it was when the user asked for it.
 */
export class JobSnapshots extends Context.Service<
  JobSnapshots,
  {
    readonly put: (config: GeneratorConfig) => string;
    readonly get: (id: string) => GeneratorConfig | undefined;
    readonly release: (ids: ReadonlyArray<string>) => void;
    readonly clear: () => void;
  }
>()('exportQueue/JobSnapshots') {}

export function makeJobSnapshots(): JobSnapshots['Service'] {
  const snapshots = new Map<string, GeneratorConfig>();
  let next = 0;
  return {
    put: (config) => {
      const id = `job-${++next}`;
      snapshots.set(id, structuredClone(config));
      return id;
    },
    get: (id) => snapshots.get(id),
    release: (ids) => ids.forEach((id) => snapshots.delete(id)),
    clear: () => snapshots.clear(),
  };
}

export type ExportProgress = { phase: string; progress: number | null };
export type ExportRequest = { config: GeneratorConfig; format: ExportJobFormat; scale: number };

/**
 * The existing export pipeline seen as one Effect per job. Cancellation is fiber
 * interruption: no AbortController is threaded through the queue.
 */
export class ExportPipeline extends Context.Service<
  ExportPipeline,
  {
    readonly run: (
      request: ExportRequest,
      report: (progress: ExportProgress) => void,
    ) => Effect.Effect<{ filename: string }, Error>;
  }
>()('exportQueue/ExportPipeline') {}

/** Raster exports only report phases; map them onto a coarse bar. */
const RASTER_PROGRESS: Record<StudioRasterPhase, number> = {
  preparing: 0.05,
  rendering: 0.35,
  encoding: 0.7,
  downloading: 0.95,
};

export const ExportPipelineLive = Layer.succeed(ExportPipeline, {
  run: ({ config, format, scale }, report) => {
    if (format === 'png' || format === 'webp') {
      const filename = `${exportBaseName(config)}${scale !== 1 ? `@${scale}x` : ''}.${format}`;
      return createStudioRasterExport(config, filename, {
        format,
        scale,
        onPhase: (phase) => report({ phase, progress: RASTER_PROGRESS[phase] }),
      });
    }
    let phase = 'preparing';
    return Effect.tryPromise({
      // Effect aborts this signal when the job fiber is interrupted.
      try: (signal) =>
        renderVideoExport(
          config,
          format,
          {
            signal,
            onPhase: (value) => {
              phase = value;
              report({ phase, progress: null });
            },
            onProgress: (progress) => report({ phase, progress }),
          },
          generateSceneWithPacks,
        ),
      catch: (cause) => (cause instanceof Error ? cause : new Error('The encoder failed.')),
    }).pipe(
      Effect.tap(() => Effect.sync(() => report({ phase: 'downloading', progress: 1 }))),
      Effect.flatMap(({ blob, filename }) => downloadStudioRaster(blob, filename).pipe(Effect.as({ filename }))),
    );
  },
});

/** Drops progress reports that would not change the rendered percentage or phase. */
export function dedupeProgress(report: (progress: ExportProgress) => void): (progress: ExportProgress) => void {
  let last = '';
  return (progress) => {
    const key = `${progress.phase}:${progress.progress === null ? '-' : Math.floor(progress.progress * 100)}`;
    if (key === last) return;
    last = key;
    report(progress);
  };
}

/** One job as a Stream of queue messages: progress reports, then exactly one outcome. */
export function exportJobStream(
  pipeline: ExportPipeline['Service'],
  snapshots: JobSnapshots['Service'],
  args: { id: string; format: ExportJobFormat; scale: number },
): Stream.Stream<ExportQueueMessage> {
  const { id, format, scale } = args;
  return Stream.callback<ExportQueueMessage>((queue) =>
    Effect.gen(function* () {
      const config = snapshots.get(id);
      const report = dedupeProgress(({ phase, progress }) => {
        Queue.offerUnsafe(queue, ExportQueueMessage.ReportedExportProgress({ id, phase, progress }));
      });
      const outcome =
        config === undefined
          ? Result.fail(new Error('This export is no longer available. Add it to the queue again.'))
          : yield* Effect.result(pipeline.run({ config, format, scale }, report));
      yield* Queue.offer(
        queue,
        Result.isSuccess(outcome)
          ? ExportQueueMessage.SucceededRunExport({ id, filename: outcome.success.filename })
          : ExportQueueMessage.FailedRunExport({ id, reason: outcome.failure.message }),
      );
      yield* Queue.end(queue);
    }),
  );
}

export class RunExport extends Command.Service<RunExport>()('exportQueue/RunExport', {
  args: { id: Schema.String, format: ExportJobFormat, scale: Schema.Number },
  success: ExportQueueMessage,
  stream: true,
  group: ['id'],
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pipeline = yield* ExportPipeline;
      const snapshots = yield* JobSnapshots;
      return (args) => exportJobStream(pipeline, snapshots, args);
    }),
  );
}

export class ReleaseSnapshots extends Command.Service<ReleaseSnapshots>()('exportQueue/ReleaseSnapshots', {
  args: { ids: Schema.Array(Schema.String) },
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const snapshots = yield* JobSnapshots;
      return ({ ids }) => Effect.sync(() => snapshots.release(ids));
    }),
  );
}
