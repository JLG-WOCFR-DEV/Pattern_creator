import type { BrandFormatId } from './types.js';

export class BrandPackRenderError extends Error {
  readonly _tag = 'BrandPackRenderError';
  readonly formatId: BrandFormatId;
  readonly stage: 'svg' | 'image' | 'canvas' | 'png' | 'bytes';
  constructor(formatId: BrandFormatId, stage: BrandPackRenderError['stage'], cause: unknown) {
    super(`Could not render ${formatId} (${stage}).`, { cause });
    this.formatId = formatId;
    this.stage = stage;
  }
}

export class BrandPackArchiveError extends Error {
  readonly _tag = 'BrandPackArchiveError';
  constructor(cause: unknown) {
    super('Could not create the brand pack ZIP.', { cause });
  }
}

export class BrandPackDownloadError extends Error {
  readonly _tag = 'BrandPackDownloadError';
  readonly filename: string;
  constructor(filename: string, cause: unknown) {
    super(`Could not download ${filename}.`, { cause });
    this.filename = filename;
  }
}

export class BrandPackPreparationError extends Error {
  readonly _tag = 'BrandPackPreparationError';
  constructor(cause: unknown) {
    super('Could not prepare the brand pack export. Please try again.', { cause });
  }
}

export type BrandPackExportError =
  | BrandPackRenderError
  | BrandPackArchiveError
  | BrandPackDownloadError
  | BrandPackPreparationError;
