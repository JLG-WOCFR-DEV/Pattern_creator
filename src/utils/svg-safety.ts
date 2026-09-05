const SAFE_PAINT = /^(?:#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla)\(\s*[-+.%\d\s,]+\)|[a-z][a-z0-9-]*)$/iu;
const SAFE_FONT_FAMILY = /^[\p{L}\p{N}\s,"'._-]+$/u;
const SAFE_TRANSFORM = /^(?:(?:matrix|translate|scale|rotate|skewX|skewY)\s*\(\s*[-+\d.eE,\s]+\)\s*)+$/u;
const SAFE_PATH_DATA = /^[MmZzLlHhVvCcSsQqTtAaEe0-9+.,\s-]+$/u;
const SAFE_POINTS = /^[-+\d.eE,\s]+$/u;
const SAFE_DASH_ARRAY = /^(?:none|[-+\d.eE,\s]+)$/u;
const DANGEROUS_SVG_MARKUP =
  /(?:<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|<(?:script|foreignObject|iframe|object|embed|audio|video|canvas|image)\b|\son[a-z][a-z0-9:_-]*\s*=|(?:href|xlink:href)\s*=\s*["']\s*(?!#)|url\(\s*["']?\s*(?!#)|(?:javascript|vbscript|data:text\/html)\s*:)/iu;

export function escapeXmlAttribute(value: string): string {
  return value
    .replaceAll(/&/gu, '&amp;')
    .replaceAll(/</gu, '&lt;')
    .replaceAll(/>/gu, '&gt;')
    .replaceAll(/"/gu, '&quot;')
    .replaceAll(/'/gu, '&apos;');
}

export function sanitizeSvgPaint(value: unknown, fallback = 'none'): string {
  if (typeof value !== 'string') return fallback;
  const candidate = value.trim();
  if (candidate.length === 0 || candidate.length > 96 || !SAFE_PAINT.test(candidate)) return fallback;
  return candidate;
}

export function sanitizeFontFamily(value: unknown, fallback = 'monospace'): string {
  if (typeof value !== 'string') return fallback;
  const candidate = value.trim();
  if (candidate.length === 0 || candidate.length > 160 || !SAFE_FONT_FAMILY.test(candidate)) return fallback;
  return candidate;
}

export function sanitizeSvgTransform(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const candidate = value.trim();
  if (candidate.length === 0 || candidate.length > 512 || !SAFE_TRANSFORM.test(candidate)) return undefined;
  return candidate;
}

export function sanitizeSvgPathData(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const candidate = value.trim();
  if (candidate.length === 0 || candidate.length > 100_000 || !SAFE_PATH_DATA.test(candidate)) return undefined;
  return candidate;
}

export function sanitizeSvgPoints(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const candidate = value.trim();
  if (candidate.length === 0 || candidate.length > 50_000 || !SAFE_POINTS.test(candidate)) return undefined;
  return candidate;
}

export function sanitizeStrokeDasharray(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const candidate = value.trim();
  if (candidate.length === 0 || candidate.length > 256 || !SAFE_DASH_ARRAY.test(candidate)) return undefined;
  return candidate;
}

export function finiteSvgNumber(value: unknown, fallback = 0, min = -1_000_000, max = 1_000_000): number {
  const candidate =
    typeof value === 'number' ? value : typeof value === 'string' ? Number.parseFloat(value) : Number.NaN;
  if (!Number.isFinite(candidate)) return fallback;
  return Math.min(max, Math.max(min, candidate));
}

/**
 * Defense for legacy SVG strings loaded from browser storage before they are
 * mounted with `innerHTML`. New SVGs are produced by the escaped renderer, but
 * old/localStorage values must still be treated as untrusted input.
 */
export function isSafeSvgMarkup(value: unknown, maxLength = 2_000_000): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > maxLength) return false;
  const candidate = value.trim();
  if (!/^<svg(?:\s|>)/iu.test(candidate) || !/<\/svg>$/iu.test(candidate)) return false;
  return !DANGEROUS_SVG_MARKUP.test(candidate);
}
