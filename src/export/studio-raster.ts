import type { GeneratorConfig } from '../generator/types.js';
import { exportBaseName } from '../app/export-names.js';
import {
  StudioRasterPreparationError,
  type StudioRasterExportError,
  type StudioRasterFormat,
} from './studio-raster-errors.js';

export type StudioRasterPhase = 'preparing' | 'rendering' | 'encoding' | 'downloading';
export type StudioRasterExportOptions = {
  format: StudioRasterFormat;
  scale?: number;
  signal?: AbortSignal;
  onPhase?: (phase: StudioRasterPhase) => void;
};
export type CompletedStudioRasterExport = { status: 'completed'; filename: string };
export type StudioRasterExportResult =
  | CompletedStudioRasterExport
  | { status: 'cancelled' }
  | { status: 'failed'; error: StudioRasterExportError };

/** Freeze the creation before lazy loading Effect; cancellation never starts a late render. */
export async function exportStudioRaster(
  config: GeneratorConfig,
  options: StudioRasterExportOptions,
): Promise<StudioRasterExportResult> {
  const settings = { ...options };
  const { signal, format } = settings;
  if (signal?.aborted) return { status: 'cancelled' };
  let stage: 'snapshot' | 'load' = 'snapshot';
  let stopWaiting: (() => void) | undefined;
  try {
    const snapshot = structuredClone(config);
    const filename = `${exportBaseName(snapshot)}.${format}`;
    stage = 'load';
    const loading = import('./studio-raster-effect.js');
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
    if (!engine || signal?.aborted) return { status: 'cancelled' };
    return await engine.runStudioRasterExport(snapshot, filename, settings);
  } catch (cause) {
    return signal?.aborted
      ? { status: 'cancelled' }
      : { status: 'failed', error: new StudioRasterPreparationError(format, stage, cause) };
  } finally {
    if (stopWaiting) signal?.removeEventListener('abort', stopWaiting);
  }
}
