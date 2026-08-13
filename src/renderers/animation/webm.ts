import type { RenderedAnimation } from './animated-svg.js';

export type WebMCodec = { mimeType: string; extension: 'webm' };

const WEBM_MIME_TYPES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'] as const;

export function selectWebMCodec(mediaRecorder?: typeof MediaRecorder): WebMCodec | null {
  if (!mediaRecorder) return null;
  const mimeType = WEBM_MIME_TYPES.find((candidate) => mediaRecorder.isTypeSupported(candidate));
  return mimeType ? { extension: 'webm', mimeType } : null;
}

export function canExportWebM(): boolean {
  if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') return false;
  const canvas = document.createElement('canvas');
  return typeof canvas.captureStream === 'function' && selectWebMCodec(MediaRecorder) !== null;
}

function wait(delayMs: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, Math.max(0, delayMs));
  });
}

async function decodeSvgFrame(svg: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

/**
 * Records deterministic SVG snapshots to a browser-owned WebM stream. Recording
 * is real-time because MediaRecorder timestamps the capture stream itself.
 */
export async function recordAnimationWebM(animation: RenderedAnimation): Promise<Blob> {
  const codec = selectWebMCodec(typeof MediaRecorder === 'undefined' ? undefined : MediaRecorder);
  if (!codec) throw new Error('WebM export is not supported by this browser.');

  const canvas = document.createElement('canvas');
  if (typeof canvas.captureStream !== 'function') throw new Error('Canvas recording is not supported by this browser.');
  canvas.width = animation.width;
  canvas.height = animation.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable.');

  const captureFps = Math.max(1, Math.min(60, ((animation.frames.length - 1) * 1000) / animation.durationMs));
  const stream = canvas.captureStream(captureFps);
  const videoTrack = stream.getVideoTracks()[0];
  if (!videoTrack) throw new Error('Canvas recording did not provide a video track.');
  const requestFrame = () => {
    if ('requestFrame' in videoTrack && typeof videoTrack.requestFrame === 'function') videoTrack.requestFrame();
  };
  const recorder = new MediaRecorder(stream, { mimeType: codec.mimeType, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  recorder.addEventListener('dataavailable', (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  });

  const stopped = new Promise<void>((resolve, reject) => {
    recorder.addEventListener('stop', () => resolve(), { once: true });
    recorder.addEventListener('error', () => reject(new Error('The browser stopped the WebM recording.')), {
      once: true,
    });
  });

  try {
    const firstFrame = animation.frames[0];
    if (!firstFrame) throw new Error('Animation contains no frames.');
    const firstImage = await decodeSvgFrame(firstFrame.svg);
    context.drawImage(firstImage, 0, 0, animation.width, animation.height);
    recorder.start();
    requestFrame();
    const startedAt = performance.now();

    for (const [offset, frame] of animation.frames.slice(1).entries()) {
      const imagePromise = decodeSvgFrame(frame.svg);
      const frameIndex = offset + 1;
      const captureTimeMs = (frameIndex / animation.frames.length) * animation.durationMs;
      await wait(startedAt + captureTimeMs - performance.now());
      const image = await imagePromise;
      context.clearRect(0, 0, animation.width, animation.height);
      context.drawImage(image, 0, 0, animation.width, animation.height);
      requestFrame();
    }
    await wait(startedAt + animation.durationMs - performance.now());
    recorder.stop();
    await stopped;
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
    for (const track of stream.getTracks()) track.stop();
  }

  if (chunks.length === 0) throw new Error('The browser produced an empty WebM recording.');
  return new Blob(chunks, { type: codec.mimeType });
}
