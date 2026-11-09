export const MP4_WIDTH = 1920;
export const MP4_HEIGHT = 1080;
export const MP4_FPS = 30;
/** Pixel sequences can reach an hour at schema limits; cap the 1080p encode at a size a browser tab can hold. */
export const PIXEL_MP4_MAX_DURATION_MS = 120_000;

export function formatVideoDuration(durationMs: number): string {
  return `${(durationMs / 1000).toFixed(1)} s`;
}

/** Actionable refusal for a pixel sequence too long to encode, or null when it fits. */
export function pixelMp4DurationError(durationMs: number): string | null {
  if (durationMs <= PIXEL_MP4_MAX_DURATION_MS) return null;
  return `This sequence lasts ${formatVideoDuration(durationMs)}; MP4 export stops at ${PIXEL_MP4_MAX_DURATION_MS / 60_000} min. Shorten holds or transitions.`;
}

/** Lightweight hint only; the lazy engine probes H.264 when an export is requested. */
export function canExportMp4(): boolean {
  return typeof window !== 'undefined' && 'VideoEncoder' in window && typeof HTMLCanvasElement !== 'undefined';
}
