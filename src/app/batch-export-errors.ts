import type { StudioRasterExportError } from '../export/studio-raster-errors.js';

export class BatchPngPreparationError extends Error {
  readonly _tag = 'BatchPngPreparationError';
  readonly stage: 'snapshot' | 'load' | 'settings' | 'unexpected';
  constructor(stage: BatchPngPreparationError['stage'], cause: unknown) {
    super('Could not prepare the PNG batch export. Please try again.', { cause });
    this.stage = stage;
  }
}

export class BatchPngItemError extends Error {
  readonly _tag = 'BatchPngItemError';
  readonly index: number;
  readonly label: string;
  override readonly cause: StudioRasterExportError;
  constructor(index: number, label: string, cause: StudioRasterExportError) {
    super(`${label}: ${cause.message}`, { cause });
    this.index = index;
    this.label = label;
    this.cause = cause;
  }
}
