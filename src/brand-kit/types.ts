import type { CanvasSpec, ColorRole } from '../generator/types.js';

export const BRAND_KIT_VERSION = 1;

export type BrandSemanticRole =
  | 'primary'
  | 'secondary'
  | 'highlight'
  | 'background'
  | 'surface'
  | 'text'
  | 'muted'
  | 'warning';

export type BrandLogo = {
  name: string;
  svg: string;
  viewBox: string;
};

export type LogoCorner = 'tl' | 'tr' | 'bl' | 'br';

export type BrandFormatId = 'hero' | 'social' | 'story' | 'square';

export type BrandFormat = {
  id: BrandFormatId;
  label: string;
  description: string;
  canvas: Pick<CanvasSpec, 'width' | 'height' | 'aspectRatio'>;
};

export type BrandKit = {
  version: typeof BRAND_KIT_VERSION;
  id: string;
  name: string;
  paletteId: string;
  roleBindings: Record<BrandSemanticRole, ColorRole>;
  colors: Record<BrandSemanticRole, string>;
  lockedRoles: ColorRole[];
  logo?: BrandLogo;
  /** Corner mark when a logo is present. Default bottom-right. Not in share URLs. */
  logoCorner: LogoCorner;
  formats: BrandFormatId[];
  updatedAt: number;
};

export type BrandKitManifest = {
  version: typeof BRAND_KIT_VERSION;
  kit: Omit<BrandKit, 'logo'> & { logoName?: string };
  formats: BrandFormat[];
};

/** Sidecar JSON written alongside multi-format brand pack PNG exports. */
export const BRAND_PACK_MANIFEST_KIND = 'brand-pack' as const;
export const BRAND_PACK_MANIFEST_VERSION = 1 as const;

export type BrandPackFileEntry = {
  formatId: BrandFormatId;
  label: string;
  filename: string;
  /** Logical canvas width (PNG is rasterScale × this). */
  width: number;
  height: number;
  aspectRatio: CanvasSpec['aspectRatio'];
  rasterScale: number;
  seed: string;
  paletteId: string;
  logoMark: boolean;
};

export type BrandPackManifest = {
  kind: typeof BRAND_PACK_MANIFEST_KIND;
  version: typeof BRAND_PACK_MANIFEST_VERSION;
  exportedAt: number;
  kit: Omit<BrandKit, 'logo'> & { logoName?: string };
  seed: string;
  paletteId: string;
  /** Semantic brand colors at export time (not the generator palette map). */
  colors: Record<BrandSemanticRole, string>;
  logoMark: boolean;
  logoCorner: 'tl' | 'tr' | 'bl' | 'br' | null;
  files: BrandPackFileEntry[];
  failed: string[];
};
