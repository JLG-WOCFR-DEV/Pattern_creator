import { Effect, Fiber, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { ExportQueueMessage } from '../export-queue/model.js';
import { dedupeProgress, type ExportPipeline, exportJobStream, makeJobSnapshots } from '../export-queue/services.js';

type Pipeline = ExportPipeline['Service'];
const isProgress = ExportQueueMessage.is('ReportedExportProgress');

const collect = (pipeline: Pipeline, id: string, snapshots = makeJobSnapshots()) =>
  Effect.runPromise(Stream.runCollect(exportJobStream(pipeline, snapshots, { id, format: 'mp4', scale: 1 })));

describe('export queue island: job stream over the Effect pipeline', () => {
  it('emits deduplicated progress, then exactly one success', async () => {
    const snapshots = makeJobSnapshots();
    const id = snapshots.put(DEFAULT_CONFIG);
    const pipeline: Pipeline = {
      run: (_request, report) =>
        Effect.sync(() => {
          report({ phase: 'rendering', progress: 0.101 });
          report({ phase: 'rendering', progress: 0.104 }); // same percent: dropped
          report({ phase: 'rendering', progress: 0.5 });
          report({ phase: 'finalizing', progress: null });
          return { filename: 'pattern.mp4' };
        }),
    };
    const messages = await collect(pipeline, id, snapshots);
    expect(messages.map(isProgress)).toEqual([true, true, true, false]);
    expect(messages.at(-1)).toEqual(ExportQueueMessage.SucceededRunExport({ id, filename: 'pattern.mp4' }));
  });

  it('turns a typed pipeline failure into a FailedRunExport message', async () => {
    const snapshots = makeJobSnapshots();
    const id = snapshots.put(DEFAULT_CONFIG);
    const pipeline: Pipeline = { run: () => Effect.fail(new Error('MP4 export failed (frame): boom')) };
    expect(await collect(pipeline, id, snapshots)).toEqual([
      ExportQueueMessage.FailedRunExport({ id, reason: 'MP4 export failed (frame): boom' }),
    ]);
  });

  it('fails cleanly when the snapshot was released', async () => {
    let ran = false;
    const pipeline: Pipeline = { run: () => Effect.sync(() => ((ran = true), { filename: 'x' })) };
    const [message] = await collect(pipeline, 'job-404');
    expect(ran).toBe(false);
    expect(ExportQueueMessage.is('FailedRunExport')(message)).toBe(true);
  });

  it('freezes the config at enqueue time', () => {
    const snapshots = makeJobSnapshots();
    const config = structuredClone(DEFAULT_CONFIG);
    const id = snapshots.put(config);
    config.seed = 'changed-after-enqueue';
    expect(snapshots.get(id)?.seed).toBe(DEFAULT_CONFIG.seed);
    snapshots.release([id]);
    expect(snapshots.get(id)).toBeUndefined();
  });

  it('interrupting the stream fiber aborts the pipeline signal and runs finalizers', async () => {
    const snapshots = makeJobSnapshots();
    const id = snapshots.put(DEFAULT_CONFIG);
    let signal: AbortSignal | undefined;
    let released = false;
    const progressed: number[] = [];
    const pipeline: Pipeline = {
      run: (_request, report) =>
        Effect.acquireUseRelease(
          Effect.void,
          () =>
            Effect.tryPromise({
              try: (abort) => {
                signal = abort;
                report({ phase: 'rendering', progress: 0.25 });
                return new Promise<{ filename: string }>(() => {}); // an encoder that never finishes
              },
              catch: () => new Error('unreachable'),
            }),
          () => Effect.sync(() => (released = true)),
        ),
    };
    const fiber = Effect.runFork(
      Stream.runForEach(exportJobStream(pipeline, snapshots, { id, format: 'webm', scale: 1 }), (message) =>
        Effect.sync(() => {
          if (isProgress(message) && message.progress !== null) progressed.push(message.progress);
        }),
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(progressed).toEqual([0.25]);
    expect(signal?.aborted).toBe(false);
    await Effect.runPromise(Fiber.interrupt(fiber));
    expect(signal?.aborted).toBe(true);
    expect(released).toBe(true);
  });

  it('dedupeProgress keeps phase changes and whole-percent steps', () => {
    const seen: string[] = [];
    const report = dedupeProgress(({ phase, progress }) => seen.push(`${phase}:${progress}`));
    report({ phase: 'preparing', progress: null });
    report({ phase: 'preparing', progress: null });
    report({ phase: 'rendering', progress: 0.011 });
    report({ phase: 'rendering', progress: 0.019 });
    report({ phase: 'rendering', progress: 0.02 });
    expect(seen).toEqual(['preparing:null', 'rendering:0.011', 'rendering:0.02']);
  });
});
