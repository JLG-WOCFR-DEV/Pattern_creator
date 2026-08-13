import type { BrandLogo } from './types.js';

export const MAX_BRAND_LOGO_BYTES = 50_000;

const UNSAFE_SVG =
  /<\/?(?:script|foreignObject|iframe|object|embed|audio|video|canvas|style)\b|\bon\w+\s*=|\b(?:href|xlink:href)\s*=\s*["']?(?:https?:|javascript:|data:)|\burl\s*\(\s*["']?\s*(?:https?:|javascript:|data:)/iu;
const SVG_TAG = /<svg\b[^>]*>/iu;

function escapeAttribute(value: string): string {
  return value.replaceAll(/[&<>'"]/gu, (character) => `&#${character.codePointAt(0) ?? 0};`);
}

export function sanitizeBrandLogo(svg: string, name: string): BrandLogo {
  const source = svg.trim();
  if (!source || source.length > MAX_BRAND_LOGO_BYTES) {
    throw new Error('The SVG logo is empty or exceeds 50 KB.');
  }
  if (!SVG_TAG.test(source) || UNSAFE_SVG.test(source) || /<!DOCTYPE|<!ENTITY/iu.test(source)) {
    throw new Error('The SVG logo contains unsupported content.');
  }

  const svgTag = source.match(SVG_TAG)?.[0] ?? '';
  const viewBox = svgTag.match(/\bviewBox\s*=\s*["']([^"']+)["']/iu)?.[1] ?? '0 0 256 256';
  const safeName =
    name
      .trim()
      .replace(/\.svg$/iu, '')
      .slice(0, 80) || 'Brand logo';
  const normalized = source.replaceAll(/<!--([\s\S]*?)-->/gu, '').replaceAll(/<\?xml[\s\S]*?\?>/giu, '');

  return { name: escapeAttribute(safeName), svg: normalized, viewBox };
}

export function logoDataUrl(logo: BrandLogo): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logo.svg)}`;
}
