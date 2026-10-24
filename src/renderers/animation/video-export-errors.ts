export type VideoExportFormat = 'mp4' | 'webm';

export class VideoExportCapabilityError extends Error {
  readonly _tag = 'VideoExportCapabilityError';
  readonly format: VideoExportFormat;
  constructor(format: VideoExportFormat, message: string, cause?: unknown) {
    super(message, { cause });
    this.format = format;
  }
}

export class VideoExportRenderError extends Error {
  readonly _tag = 'VideoExportRenderError';
  readonly format: VideoExportFormat;
  readonly frame: number;
  readonly stage: 'svg' | 'image' | 'canvas';
  constructor(format: VideoExportFormat, frame: number, stage: VideoExportRenderError['stage'], cause: unknown) {
    super(`Could not render ${format.toUpperCase()} frame ${frame + 1} (${stage}).`, { cause });
    this.format = format;
    this.frame = frame;
    this.stage = stage;
  }
}

export class VideoExportEncodingError extends Error {
  readonly _tag = 'VideoExportEncodingError';
  readonly format: VideoExportFormat;
  readonly stage: 'load' | 'setup' | 'start' | 'frame' | 'recording' | 'finalize' | 'output';
  constructor(format: VideoExportFormat, stage: VideoExportEncodingError['stage'], cause: unknown) {
    const detail = cause instanceof Error ? cause.message : 'The encoder failed.';
    super(`${format.toUpperCase()} export failed (${stage}): ${detail}`, { cause });
    this.format = format;
    this.stage = stage;
  }
}

export type VideoExportError = VideoExportCapabilityError | VideoExportRenderError | VideoExportEncodingError;
