import { VideoExportEncodingError, type VideoExportFormat } from './video-export-errors.js';
import { abortable, throwIfAborted } from './video-export.js';

/** Keep Effect and encoder code lazy, and consume late loading failures after cancellation. */
export async function loadVideoExporter<T>(
  load: () => Promise<T>,
  format: VideoExportFormat,
  signal?: AbortSignal,
): Promise<T> {
  throwIfAborted(signal);
  try {
    const engine = await abortable(load(), signal);
    throwIfAborted(signal);
    return engine;
  } catch (cause) {
    throwIfAborted(signal);
    throw new VideoExportEncodingError(format, 'load', cause);
  }
}
