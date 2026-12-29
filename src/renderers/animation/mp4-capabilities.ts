export const MP4_WIDTH = 1920;
export const MP4_HEIGHT = 1080;
export const MP4_FPS = 30;
export const MP4_BITRATE = 12_000_000;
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

let encodesH264: boolean | undefined;

/** True until `probeMp4Support` finds that WebCodecs is there without an H.264 encoder. */
export function canExportMp4(): boolean {
  if (encodesH264 === false) return false;
  return typeof window !== 'undefined' && 'VideoEncoder' in window && typeof HTMLCanvasElement !== 'undefined';
}

/** Having WebCodecs does not imply H.264, which some systems and browser builds leave out. */
export async function probeMp4Support(): Promise<boolean> {
  if (encodesH264 === undefined && canExportMp4()) {
    try {
      const { supported } = await VideoEncoder.isConfigSupported({
        codec: 'avc1.640028',
        width: MP4_WIDTH,
        height: MP4_HEIGHT,
        framerate: MP4_FPS,
        bitrate: MP4_BITRATE,
      });
      encodesH264 = supported === true;
    } catch {
      encodesH264 = false;
    }
  }
  return canExportMp4();
}
