import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { generateSceneWithPacks } from './icon-pack-runtime.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import {
  createStudioRasterImage,
  downloadStudioRaster,
  type StudioRasterExportIO,
} from '../export/studio-raster-effect.js';
import { type StudioRasterExportError, StudioRasterPreparationError } from '../export/studio-raster-errors.js';
import { BatchPngItemError, BatchPngPreparationError } from './batch-export-errors.js';
import {
  batchPngFilename,
  type BatchExportItem,
  type BatchExportOptions,
  type BatchExportResult,
  type BatchExportSummary,
} from './batch-export.js';

const browserIO: StudioRasterExportIO = { generateScene: generateSceneWithPacks, renderSvg: renderSettledExportSvg };

export async function runBatchPngExport(
  items: readonly BatchExportItem[],
  options: BatchExportOptions = {},
  io: StudioRasterExportIO = browserIO,
): Promise<BatchExportResult> {
  const summary: BatchExportSummary = { exported: 0, failures: [] };
  const { signal } = options;
  const delayMs = options.delayMs ?? 280;
  const checkpoint = Effect.suspend(() => (signal?.aborted ? Effect.interrupt : Effect.void));
  const program = Effect.gen(function* () {
    yield* checkpoint;
    if (!Number.isFinite(delayMs) || delayMs < 0)
      return yield* Effect.fail(new BatchPngPreparationError('settings', new Error('Invalid download delay.')));
    // Bounded windows retain at most two encoded blobs and preserve download order.
    for (let offset = 0; offset < items.length; offset += 2) {
      const rendered = yield* Effect.forEach(
        items.slice(offset, offset + 2),
        (item) =>
          Effect.result(
            Effect.gen(function* () {
              yield* checkpoint;
              const scene = yield* Effect.tryPromise({
                try: () => io.generateScene(item.config),
                catch: (cause) => new StudioRasterPreparationError('png', 'scene', cause),
              });
              yield* checkpoint;
              const svg = yield* Effect.try({
                try: () => io.renderSvg(scene, item.config),
                catch: (cause) => new StudioRasterPreparationError('png', 'svg', cause),
              });
              return yield* createStudioRasterImage(svg, { format: 'png', scale: 2, signal });
            }),
          ),
        { concurrency: 2 },
      );
      for (let slot = 0; slot < rendered.length; slot++) {
        yield* checkpoint;
        const index = offset + slot;
        const item = items[index]!;
        const image = rendered[slot]!;
        const result: Result.Result<void, StudioRasterExportError> = Result.isFailure(image)
          ? Result.fail(image.failure)
          : yield* Effect.result(downloadStudioRaster(image.success, batchPngFilename(item), signal));
        if (Result.isFailure(result)) summary.failures.push(new BatchPngItemError(index, item.label, result.failure));
        else summary.exported += 1;
        options.onProgress?.(index + 1, items.length, item.label);
        yield* checkpoint;
        if (Result.isSuccess(result) && index < items.length - 1 && delayMs > 0) yield* Effect.sleep(delayMs);
      }
    }
  });
  try {
    const result = await Effect.runPromise(Effect.result(program), { signal });
    return Result.isFailure(result)
      ? { status: 'failed', ...summary, error: result.failure }
      : { status: 'completed', ...summary };
  } catch (cause) {
    return signal?.aborted
      ? { status: 'cancelled', ...summary }
      : { status: 'failed', ...summary, error: new BatchPngPreparationError('unexpected', cause) };
  }
}
