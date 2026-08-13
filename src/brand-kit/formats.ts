import type { CanvasSpec } from '../generator/types.js';
import type { BrandFormat, BrandFormatId, BrandKit, BrandKitManifest } from './types.js';

export const BRAND_FORMATS: Record<BrandFormatId, BrandFormat> = {
  hero: {
    id: 'hero',
    label: 'Hero',
    description: 'Wide web header',
    canvas: { width: 1600, height: 900, aspectRatio: '16:9' },
  },
  social: {
    id: 'social',
    label: 'Social',
    description: 'Landscape social post',
    canvas: { width: 1200, height: 630, aspectRatio: 'custom' },
  },
  story: {
    id: 'story',
    label: 'Story',
    description: 'Vertical story',
    canvas: { width: 1080, height: 1920, aspectRatio: '9:16' },
  },
  square: {
    id: 'square',
    label: 'Square',
    description: 'Square post',
    canvas: { width: 1080, height: 1080, aspectRatio: '1:1' },
  },
};

export function getBrandFormats(ids: BrandFormatId[]): BrandFormat[] {
  return ids.flatMap((id) => {
    const format = BRAND_FORMATS[id];
    return format ? [format] : [];
  });
}

export function getCanvasForBrandFormat(id: BrandFormatId, background: string): CanvasSpec {
  const format = BRAND_FORMATS[id];
  return { ...format.canvas, background };
}

export function createBrandKitManifest(kit: BrandKit): BrandKitManifest {
  const { logo, ...withoutLogo } = kit;
  return {
    version: kit.version,
    kit: { ...withoutLogo, ...(logo ? { logoName: logo.name } : {}) },
    formats: getBrandFormats(kit.formats),
  };
}
