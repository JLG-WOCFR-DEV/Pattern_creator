import type { BrandLogo } from './types.js';

export type LogoCorner = 'tl' | 'tr' | 'bl' | 'br';

export type LogoPlacement = {
  /** Corner mark position. Default: bottom-right. */
  corner?: LogoCorner;
  /** Max mark width as a fraction of the shorter canvas side (default 0.12). */
  maxWidthFraction?: number;
  /** Inset from edges as a fraction of the shorter canvas side (default 0.04). */
  paddingFraction?: number;
  /** Mark opacity 0–1 (default 0.92). */
  opacity?: number;
};

export const DEFAULT_LOGO_PLACEMENT: Required<LogoPlacement> = {
  corner: 'br',
  maxWidthFraction: 0.12,
  paddingFraction: 0.04,
  opacity: 0.92,
};

function escapeAttribute(value: string): string {
  return value.replaceAll(/[&<>'"]/gu, (character) => `&#${character.codePointAt(0) ?? 0};`);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Parse canvas size from a scene SVG root (viewBox preferred, else width/height). */
export function parseSvgCanvasSize(svg: string): { width: number; height: number } | null {
  const root = svg.match(/<svg\b[^>]*>/iu)?.[0];
  if (!root) return null;

  const viewBox = root.match(/\bviewBox\s*=\s*["']([^"']+)["']/iu)?.[1];
  if (viewBox) {
    const parts = viewBox
      .trim()
      .split(/[\s,]+/u)
      .map(Number);
    if (parts.length >= 4 && parts.every((n) => Number.isFinite(n))) {
      const width = parts[2]!;
      const height = parts[3]!;
      if (width > 0 && height > 0) return { width, height };
    }
  }

  const width = Number(root.match(/\bwidth\s*=\s*["']([0-9.]+)["']/iu)?.[1]);
  const height = Number(root.match(/\bheight\s*=\s*["']([0-9.]+)["']/iu)?.[1]);
  if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
    return { width, height };
  }
  return null;
}

function parseViewBoxSize(viewBox: string): { width: number; height: number } {
  const parts = viewBox
    .trim()
    .split(/[\s,]+/u)
    .map(Number);
  if (parts.length >= 4 && parts.every((n) => Number.isFinite(n)) && parts[2]! > 0 && parts[3]! > 0) {
    return { width: parts[2]!, height: parts[3]! };
  }
  return { width: 256, height: 256 };
}

/**
 * Normalize a sanitized logo SVG so it can be nested: drop absolute width/height/x/y
 * and force explicit dimensions for the mark box.
 */
export function prepareNestedLogoSvg(logo: BrandLogo, markWidth: number, markHeight: number): string {
  const source = logo.svg.trim();
  const tagMatch = source.match(/<svg\b([^>]*)>/iu);
  if (!tagMatch || tagMatch.index === undefined) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${escapeAttribute(logo.viewBox)}" width="${markWidth}" height="${markHeight}" preserveAspectRatio="xMidYMid meet"></svg>`;
  }

  let attrs = tagMatch[1]!
    .replace(/\b(?:width|height|x|y)\s*=\s*["'][^"']*["']/giu, '')
    .replace(/\bpreserveAspectRatio\s*=\s*["'][^"']*["']/giu, '')
    .trim();

  if (!/\bviewBox\s*=/iu.test(attrs)) {
    attrs = `${attrs} viewBox="${escapeAttribute(logo.viewBox)}"`.trim();
  }

  const open = `<svg ${attrs} width="${markWidth}" height="${markHeight}" preserveAspectRatio="xMidYMid meet">`;
  return `${open}${source.slice(tagMatch.index + tagMatch[0].length)}`;
}

function markPosition(
  canvas: { width: number; height: number },
  mark: { width: number; height: number },
  corner: LogoCorner,
  padding: number,
): { x: number; y: number } {
  switch (corner) {
    case 'tl':
      return { x: padding, y: padding };
    case 'tr':
      return { x: canvas.width - padding - mark.width, y: padding };
    case 'bl':
      return { x: padding, y: canvas.height - padding - mark.height };
    case 'br':
    default:
      return { x: canvas.width - padding - mark.width, y: canvas.height - padding - mark.height };
  }
}

/**
 * Inject a sanitized brand logo as a corner mark on a settled scene SVG.
 * No-op when the root canvas size cannot be parsed. Does not mutate the logo source.
 */
export function injectBrandLogoMark(svg: string, logo: BrandLogo, placement: LogoPlacement = {}): string {
  const canvas = parseSvgCanvasSize(svg);
  if (!canvas) return svg;

  const corner = placement.corner ?? DEFAULT_LOGO_PLACEMENT.corner;
  const maxWidthFraction = clamp(placement.maxWidthFraction ?? DEFAULT_LOGO_PLACEMENT.maxWidthFraction, 0.04, 0.35);
  const paddingFraction = clamp(placement.paddingFraction ?? DEFAULT_LOGO_PLACEMENT.paddingFraction, 0.01, 0.12);
  const opacity = clamp(placement.opacity ?? DEFAULT_LOGO_PLACEMENT.opacity, 0.15, 1);

  const shortSide = Math.min(canvas.width, canvas.height);
  const maxSide = shortSide * maxWidthFraction;
  const padding = shortSide * paddingFraction;
  const logoBox = parseViewBoxSize(logo.viewBox);
  const aspect = logoBox.width / logoBox.height;

  let markWidth = maxSide;
  let markHeight = markWidth / aspect;
  if (markHeight > maxSide) {
    markHeight = maxSide;
    markWidth = markHeight * aspect;
  }

  // Keep mark inside canvas when padding is large relative to size.
  markWidth = Math.min(markWidth, Math.max(8, canvas.width - padding * 2));
  markHeight = Math.min(markHeight, Math.max(8, canvas.height - padding * 2));

  const { x, y } = markPosition(canvas, { width: markWidth, height: markHeight }, corner, padding);
  const nested = prepareNestedLogoSvg(logo, markWidth, markHeight);
  const mark = `<g data-brand-logo="${escapeAttribute(logo.name)}" data-brand-logo-corner="${corner}" transform="translate(${x.toFixed(2)},${y.toFixed(2)})" opacity="${opacity}" pointer-events="none">${nested}</g>`;

  const closeIdx = svg.lastIndexOf('</svg>');
  if (closeIdx === -1) return svg;
  return `${svg.slice(0, closeIdx)}${mark}\n${svg.slice(closeIdx)}`;
}
