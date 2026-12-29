import { canExportMp4, probeMp4Support } from '../renderers/animation/mp4-capabilities.js';
import { canExportWebM } from '../renderers/animation/webm.js';

/** Formats that depend on an encoder the browser may not have. */
export type FormatSupport = { webp: boolean; webm: boolean; mp4: boolean };

let webpSupport: boolean | undefined;

/** Safari draws WebP but does not encode it: it silently returns a PNG instead. */
export function canExportWebP(): boolean {
  if (webpSupport === undefined) {
    if (typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    webpSupport = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  }
  return webpSupport;
}

/** What is known right now. MP4 is assumed to work wherever WebCodecs exists until `probeFormatSupport` answers. */
export function currentFormatSupport(): FormatSupport {
  return { webp: canExportWebP(), webm: canExportWebM(), mp4: canExportMp4() };
}

/** Asks the browser whether it really encodes H.264 at the exported size. */
export async function probeFormatSupport(): Promise<FormatSupport> {
  await probeMp4Support();
  return currentFormatSupport();
}

/** Best animated format this browser can produce: MP4, then WebM, then animated SVG. */
export function preferredAnimatedFormat(support = currentFormatSupport()): 'mp4' | 'webm' | 'animated-svg' {
  if (support.mp4) return 'mp4';
  return support.webm ? 'webm' : 'animated-svg';
}

/** Replaces a format this browser cannot produce by the closest one it can. */
export function availableFormat<T extends string>(
  format: T,
  support = currentFormatSupport(),
): T | 'png' | 'mp4' | 'webm' | 'animated-svg' {
  if (format === 'webp' && !support.webp) return 'png';
  if ((format === 'webm' && !support.webm) || (format === 'mp4' && !support.mp4))
    return preferredAnimatedFormat(support);
  return format;
}

const FORMAT_LABELS = { png: 'PNG', mp4: 'MP4', webm: 'WebM', 'animated-svg': 'Animated SVG' } as const;
const MISSING = {
  webp: 'This browser cannot create WebP images.',
  webm: 'This browser cannot record WebM videos.',
  mp4: 'This browser cannot encode MP4 videos.',
} as const;

/** One sentence per missing format, naming what to use instead. */
export function unsupportedFormatHints(support: FormatSupport): string[] {
  return (['webp', 'webm', 'mp4'] as const)
    .filter((format) => !support[format])
    .map((format) => {
      const other = availableFormat(format, support);
      return `${MISSING[format]} Use ${FORMAT_LABELS[other as keyof typeof FORMAT_LABELS]} instead.`;
    });
}
