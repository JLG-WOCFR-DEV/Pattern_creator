import { BrowserHost } from '@effect/ui/html';
import { Effect, Exit, Layer, Scope } from 'effect';
import type { GeneratorConfig } from '../generator/types.js';
import { ExportQueue } from './ExportQueue.js';
import { type ExportJobFormat, type ExportQueueEvents, ExportQueueMessage } from './model.js';
import {
  ExportPipeline,
  ExportPipelineLive,
  JobSnapshots,
  makeJobSnapshots,
  ReleaseSnapshots,
  RunExport,
} from './services.js';

export type ExportQueueRequest = { config: GeneratorConfig; format: ExportJobFormat; scale: number; label: string };

export type ExportQueueHandle = {
  /** Freezes the config now and queues the job; returns the job id. */
  enqueue: (request: ExportQueueRequest) => string;
  /** Interrupts running jobs, removes the island's DOM and releases snapshots. */
  dispose: () => Promise<void>;
};

export type MountExportQueueOptions = {
  onSettled?: (event: ExportQueueEvents) => void;
  /** Test seam: replaces the browser export pipeline. */
  pipeline?: Layer.Layer<ExportPipeline>;
};

/**
 * Mounts the Effect UI export queue into `host`. The island owns a child element
 * so React never reconciles nodes that Effect UI renders, and a StrictMode
 * remount gets a fresh element while the previous one is torn down.
 */
export function mountExportQueue(host: Element, options: MountExportQueueOptions = {}): ExportQueueHandle {
  const container = host.ownerDocument.createElement('div');
  host.append(container);
  const snapshots = makeJobSnapshots();
  const scope = Scope.makeUnsafe();
  const services = Layer.mergeAll(RunExport.layer, ReleaseSnapshots.layer).pipe(
    Layer.provide(Layer.succeed(JobSnapshots, snapshots)),
    Layer.provide(options.pipeline ?? ExportPipelineLive),
  );
  // Messages sent before the root exists are replayed once it mounts.
  const early: ExportQueueMessage[] = [];
  let send: ((message: ExportQueueMessage) => void) | null = null;
  let disposed = false;
  Effect.runFork(
    BrowserHost.mountEffect(ExportQueue, {}, container, {
      head: false,
      key: 'export-queue',
      onEmit: (event) => options.onSettled?.(event),
    }).pipe(
      Effect.provide(services),
      Scope.provide(scope),
      Effect.tap((root) =>
        Effect.sync(() => {
          if (disposed) return;
          send = root.send;
          early.splice(0).forEach(root.send);
        }),
      ),
    ),
  );
  return {
    enqueue: ({ config, format, scale, label }) => {
      const id = snapshots.put(config);
      const message = ExportQueueMessage.RequestedExport({ id, label, format, scale });
      if (send) send(message);
      else early.push(message);
      return id;
    },
    dispose: async () => {
      if (disposed) return;
      disposed = true;
      send = null;
      await Effect.runPromise(Scope.close(scope, Exit.void));
      snapshots.clear();
      container.remove();
    },
  };
}
