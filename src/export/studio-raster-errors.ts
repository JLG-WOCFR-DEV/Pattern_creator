export type StudioRasterFormat = 'png' | 'webp';

export class StudioRasterPreparationError extends Error {
  readonly _tag = 'StudioRasterPreparationError';
  readonly format: StudioRasterFormat;
  readonly stage: 'snapshot' | 'load' | 'settings' | 'scene' | 'svg' | 'unexpected';
  constructor(format: StudioRasterFormat, stage: StudioRasterPreparationError['stage'], cause: unknown) {
    super(`Could not prepare the ${format === 'png' ? 'PNG' : 'WebP'} export. Please try again.`, { cause });
    this.format = format;
    this.stage = stage;
  }
}

export class StudioRasterRenderError extends Error {
  readonly _tag = 'StudioRasterRenderError';
  readonly format: StudioRasterFormat;
  readonly stage: 'image' | 'canvas';
  constructor(format: StudioRasterFormat, stage: StudioRasterRenderError['stage'], cause: unknown) {
    super(`${format === 'png' ? 'PNG' : 'WebP'} export failed: the image could not be rendered. Please try again.`, {
      cause,
    });
    this.format = format;
    this.stage = stage;
  }
}

export class StudioRasterEncodingError extends Error {
  readonly _tag = 'StudioRasterEncodingError';
  readonly format: StudioRasterFormat;
  readonly actualMimeType: string | null;
  constructor(format: StudioRasterFormat, actualMimeType: string | null, cause?: unknown) {
    super(
      format === 'webp'
        ? 'WebP export failed: the browser could not produce a WebP image. Try PNG.'
        : 'PNG export failed: the browser could not produce a PNG image.',
      { cause },
    );
    this.format = format;
    this.actualMimeType = actualMimeType;
  }
}

export class StudioRasterDownloadError extends Error {
  readonly _tag = 'StudioRasterDownloadError';
  readonly filename: string;
  constructor(filename: string, cause: unknown) {
    super(`Could not download ${filename}. Please try again.`, { cause });
    this.filename = filename;
  }
}

export type StudioRasterExportError =
  | StudioRasterPreparationError
  | StudioRasterRenderError
  | StudioRasterEncodingError
  | StudioRasterDownloadError;
