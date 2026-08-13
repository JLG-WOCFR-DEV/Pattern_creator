import type { MaskOverlayConfig } from '../../generator/types.js';

export type MaskSvgParts = {
  defs: string;
  body: string;
};

const EMPTY: MaskSvgParts = { defs: '', body: '' };

/**
 * Attention mask drawn above patterns: darkens edges while keeping the centre clear.
 * Uses multiply so it sits on top of colours without hard clipping content.
 */
export function emitMaskOverlaySvg(
  mask: MaskOverlayConfig,
  width: number,
  height: number,
  refId: (name: string) => string,
  seamlessInset = 0,
): MaskSvgParts {
  if (mask.kind === 'none' || mask.intensity <= 0.001) return EMPTY;

  const clip = seamlessInset > 0 ? ` clip-path="url(#${refId('seamless-safe-clip')})"` : '';
  const feather = Math.min(0.95, Math.max(0.05, mask.feather));

  // Cap intensity so Frame chips never become a solid black sheet.
  const safeOpacity = Math.min(0.55, mask.intensity).toFixed(3);

  if (mask.kind === 'vignette' || mask.kind === 'radial-soft') {
    // Higher feather → clear zone extends further; radial-soft keeps a tighter clear centre.
    const clearEnd = mask.kind === 'radial-soft' ? 0.32 + feather * 0.28 : 0.5 + feather * 0.28;
    const mid = Math.min(0.94, clearEnd + 0.1 + (1 - feather) * 0.12);
    const gradientId = refId('mask-overlay-grad');
    // Edge stop-opacity stays partial — full black at 100% + multiply was unusable.
    const defs = `<radialGradient id="${gradientId}" cx="50%" cy="50%" r="72%">
    <stop offset="0%" stop-color="#000000" stop-opacity="0" />
    <stop offset="${(clearEnd * 100).toFixed(1)}%" stop-color="#000000" stop-opacity="0" />
    <stop offset="${(mid * 100).toFixed(1)}%" stop-color="#000000" stop-opacity="0.28" />
    <stop offset="100%" stop-color="#000000" stop-opacity="0.55" />
  </radialGradient>`;
    const body = `<rect data-mask-overlay="${mask.kind}" x="0" y="0" width="${width}" height="${height}" fill="url(#${gradientId})" opacity="${safeOpacity}" style="mix-blend-mode:multiply"${clip} />`;
    return { defs, body };
  }

  // rounded-frame: white = show dark overlay, black = keep centre clear
  const short = Math.min(width, height);
  const margin = short * (0.05 + (1 - feather) * 0.05);
  const radius = short * Math.min(0.35, Math.max(0, mask.radiusRatio));
  const maskId = refId('mask-overlay-frame');
  const blurId = refId('mask-overlay-blur');
  const blurStd = Math.max(0.5, short * 0.014 * feather);

  const defs = `<filter id="${blurId}" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${blurStd.toFixed(2)}" /></filter>
  <mask id="${maskId}" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}">
    <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" />
    <rect x="${margin.toFixed(2)}" y="${margin.toFixed(2)}" width="${(width - margin * 2).toFixed(2)}" height="${(height - margin * 2).toFixed(2)}" rx="${radius.toFixed(2)}" ry="${radius.toFixed(2)}" fill="#000000" filter="url(#${blurId})" />
  </mask>`;
  const body = `<rect data-mask-overlay="rounded-frame" x="0" y="0" width="${width}" height="${height}" fill="#000000" opacity="${safeOpacity}" mask="url(#${maskId})" style="mix-blend-mode:multiply"${clip} />`;
  return { defs, body };
}
