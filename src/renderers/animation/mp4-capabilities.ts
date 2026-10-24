export const MP4_WIDTH = 1920;
export const MP4_HEIGHT = 1080;
export const MP4_FPS = 30;

/** Lightweight hint only; the lazy engine probes H.264 when an export is requested. */
export function canExportMp4(): boolean {
  return typeof window !== 'undefined' && 'VideoEncoder' in window && typeof HTMLCanvasElement !== 'undefined';
}
