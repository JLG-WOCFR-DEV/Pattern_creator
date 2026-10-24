import type { RenderedAnimation } from './animated-svg.js';
import { loadVideoExporter } from './video-export-loader.js';
import type { VideoExportOptions } from './video-export-types.js';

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

/** Loads the scoped Effect recorder only when an export is requested. */
export async function recordAnimationWebM(
  animation: RenderedAnimation,
  options: VideoExportOptions = {},
): Promise<Blob> {
  const engine = await loadVideoExporter(() => import('./webm-effect.js'), 'webm', options.signal);
  return engine.recordAnimationWebMEffect(animation, options);
}
