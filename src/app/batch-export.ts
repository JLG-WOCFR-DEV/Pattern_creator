import type { GeneratorConfig } from '../generator/types.js';
import { BatchPngPreparationError, type BatchPngItemError } from './batch-export-errors.js';

export type BatchExportItem = { config: GeneratorConfig; label: string };
export type BatchExportOptions = {
  delayMs?: number;
  signal?: AbortSignal;
  /** Number of settled items, including failures, rather than the next item started. */
  onProgress?: (completed: number, total: number, label: string) => void;
};
export type BatchExportSummary = { exported: number; failures: BatchPngItemError[] };
export type BatchExportResult = BatchExportSummary &
  ({ status: 'completed' | 'cancelled' } | { status: 'failed'; error: BatchPngPreparationError });

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/gu, '-')
      .replaceAll(/(^-|-$)/gu, '') || 'variant'
  );
}

export function batchPngFilename(item: BatchExportItem): string {
  return `pattern-${slug(item.label)}-${slug(item.config.seed.slice(0, 10))}.png`;
}

/** Freeze the complete batch before loading Effect, including history names and nested settings. */
export async function exportVariantsAsPng(
  items: readonly BatchExportItem[],
  options: BatchExportOptions = {},
): Promise<BatchExportResult> {
  const settings = { ...options };
  const { signal } = settings;
  const empty = { exported: 0, failures: [] };
  if (signal?.aborted) return { status: 'cancelled', ...empty };
  let stage: 'snapshot' | 'load' = 'snapshot';
  let stopWaiting: (() => void) | undefined;
  try {
    const snapshot = structuredClone(items);
    stage = 'load';
    const loading = import('./batch-export-effect.js');
    const engine = signal
      ? await Promise.race([
          loading,
          new Promise<null>((resolve) => {
            stopWaiting = () => resolve(null);
            signal.addEventListener('abort', stopWaiting, { once: true });
            if (signal.aborted) stopWaiting();
          }),
        ])
      : await loading;
    if (!engine || signal?.aborted) return { status: 'cancelled', ...empty };
    return await engine.runBatchPngExport(snapshot, settings);
  } catch (cause) {
    return signal?.aborted
      ? { status: 'cancelled', ...empty }
      : { status: 'failed', ...empty, error: new BatchPngPreparationError(stage, cause) };
  } finally {
    if (stopWaiting) signal?.removeEventListener('abort', stopWaiting);
  }
}
