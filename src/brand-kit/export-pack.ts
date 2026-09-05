import type { GeneratorConfig } from '../generator/types.js';
import { generateScene } from '../generator/generateScene.js';
import { getCanvasForBrandFormat } from './formats.js';
import type { BrandFormatId, BrandKit, BrandPackFileEntry, BrandPackManifest } from './types.js';
import { BRAND_PACK_MANIFEST_KIND, BRAND_PACK_MANIFEST_VERSION } from './types.js';
import { injectBrandLogoMark, type LogoPlacement } from './logo-placement.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { isRasterBlob } from '../export/raster.js';
import { zipBlob } from '../export/zip.js';

/** PNG raster scale used by brand pack exports (matches single PNG export). */
export const BRAND_PACK_RASTER_SCALE = 2;

export type BrandPackItem = {
  formatId: BrandFormatId;
  label: string;
  config: GeneratorConfig;
  filename: string;
};

export type BrandPackExportOptions = {
  delayMs?: number;
  formatIds?: readonly BrandFormatId[];
  /** Corner mark when the kit has a sanitized logo. Default bottom-right. */
  logoPlacement?: LogoPlacement;
  /** When false, skip downloading the pack sidecar JSON (default true). */
  downloadManifest?: boolean;
  onProgress?: (index: number, total: number, label: string) => void;
};

/**
 * Settled scene SVG for one brand format, with optional logo corner mark.
 * Pure of downloads — used by pack export and tests.
 */
export function renderBrandPackSvg(config: GeneratorConfig, kit: BrandKit, logoPlacement?: LogoPlacement): string {
  const scene = generateScene(config);
  const settled = renderSettledExportSvg(scene, config);
  if (!kit.logo) return settled;
  return injectBrandLogoMark(settled, kit.logo, logoPlacement);
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/gu, '-')
      .replaceAll(/(^-|-$)/gu, '') || 'brand'
  );
}

/**
 * Build one settled config per brand format: same scene identity, canvas remapped
 * to the format size. Palette stays the current scene palette (already brand-applied).
 */
export function createBrandPackConfigs(
  base: GeneratorConfig,
  kit: BrandKit,
  formatIds: readonly BrandFormatId[] = kit.formats,
): BrandPackItem[] {
  const ids = formatIds.length > 0 ? formatIds : (['hero', 'social', 'story', 'square'] as BrandFormatId[]);
  const kitSlug = slug(kit.name);

  return ids.map((formatId) => {
    const canvas = getCanvasForBrandFormat(formatId, base.canvas.background);
    // Preserve aspect via canvas fields; keep grid density feeling by scaling cellSize softly.
    const scale = Math.min(canvas.width / base.canvas.width, canvas.height / base.canvas.height);
    const cellSize = Math.max(40, Math.round(base.grid.cellSize * Math.min(1.25, Math.max(0.55, scale))));
    const config: GeneratorConfig = {
      ...base,
      canvas: {
        ...base.canvas,
        width: canvas.width,
        height: canvas.height,
        aspectRatio: canvas.aspectRatio,
        background: canvas.background,
      },
      grid: {
        ...base.grid,
        cellSize,
      },
    };
    return {
      formatId,
      label: formatId,
      config,
      filename: `${kitSlug}-${formatId}-${slug(base.seed.slice(0, 8))}.png`,
    };
  });
}

async function rasterizePng(svg: string): Promise<Blob | null> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth * 2;
  canvas.height = image.naturalHeight * 2;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Sidecar JSON for a brand pack: generated filenames, dimensions, seed, and
 * semantic palette roles. Logo SVG is never embedded (name only).
 */
export function createBrandPackManifest(
  base: GeneratorConfig,
  kit: BrandKit,
  items: readonly BrandPackItem[],
  options: {
    failed?: readonly string[];
    logoPlacement?: LogoPlacement;
    exportedAt?: number;
    /** When set, only list these filenames as successfully exported. */
    exportedFilenames?: ReadonlySet<string>;
  } = {},
): BrandPackManifest {
  const { logo, ...withoutLogo } = kit;
  const logoMark = Boolean(logo);
  const failed = [...(options.failed ?? [])];
  const failedLabels = new Set(failed);
  const exportedNames = options.exportedFilenames;

  const files: BrandPackFileEntry[] = items.flatMap((item) => {
    if (failedLabels.has(item.label)) return [];
    if (exportedNames && !exportedNames.has(item.filename)) return [];
    return [
      {
        formatId: item.formatId,
        label: item.label,
        filename: item.filename,
        width: item.config.canvas.width,
        height: item.config.canvas.height,
        aspectRatio: item.config.canvas.aspectRatio,
        rasterScale: BRAND_PACK_RASTER_SCALE,
        seed: item.config.seed,
        paletteId: item.config.paletteId,
        logoMark,
      },
    ];
  });

  return {
    kind: BRAND_PACK_MANIFEST_KIND,
    version: BRAND_PACK_MANIFEST_VERSION,
    exportedAt: options.exportedAt ?? Date.now(),
    kit: { ...withoutLogo, ...(logo ? { logoName: logo.name } : {}) },
    seed: base.seed,
    paletteId: base.paletteId,
    colors: { ...kit.colors },
    logoMark,
    logoCorner: logoMark ? (options.logoPlacement?.corner ?? 'br') : null,
    files,
    failed,
  };
}

function packSlug(kit: BrandKit, seed: string): string {
  const kitSlug =
    kit.name
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/gu, '-')
      .replaceAll(/(^-|-$)/gu, '') || 'brand';
  const seedSlug =
    seed
      .toLowerCase()
      .slice(0, 8)
      .replaceAll(/[^a-z0-9]+/gu, '-')
      .replaceAll(/(^-|-$)/gu, '') || 'seed';
  return `${kitSlug}-pack-${seedSlug}`;
}

export function brandPackManifestFilename(kit: BrandKit, seed: string): string {
  return `${packSlug(kit, seed)}.json`;
}

export function brandPackZipFilename(kit: BrandKit, seed: string): string {
  return `${packSlug(kit, seed)}.zip`;
}

/** One ZIP of PNGs + sidecar JSON. Falls back to sequential downloads if ZIP fails. */
export async function exportBrandPackPngs(
  base: GeneratorConfig,
  kit: BrandKit,
  options: BrandPackExportOptions = {},
): Promise<{ exported: number; failed: string[]; manifest: BrandPackManifest }> {
  const items = createBrandPackConfigs(base, kit, options.formatIds ?? kit.formats);
  let exported = 0;
  const failed: string[] = [];
  const exportedFilenames = new Set<string>();
  const zipEntries: Array<{ name: string; bytes: Uint8Array }> = [];

  let completed = 0;
  const renderedItems = await Promise.all(
    items.map(async (item) => {
      try {
        const svg = renderBrandPackSvg(item.config, kit, options.logoPlacement);
        const blob = await rasterizePng(svg);
        if (!isRasterBlob(blob, 'image/png')) return { item, bytes: null };
        return { item, bytes: new Uint8Array(await blob.arrayBuffer()) };
      } catch {
        return { item, bytes: null };
      } finally {
        completed += 1;
        options.onProgress?.(completed, items.length, item.label);
      }
    }),
  );

  for (const { item, bytes } of renderedItems) {
    if (!bytes) {
      failed.push(item.label);
      continue;
    }
    zipEntries.push({ name: item.filename, bytes });
    exportedFilenames.add(item.filename);
    exported += 1;
  }

  const manifest = createBrandPackManifest(base, kit, items, {
    failed,
    logoPlacement: options.logoPlacement,
    exportedFilenames,
  });

  if (options.downloadManifest !== false) {
    const json = new TextEncoder().encode(JSON.stringify(manifest, null, 2));
    zipEntries.push({ name: brandPackManifestFilename(kit, base.seed), bytes: json });
  }

  if (zipEntries.length > 0) {
    try {
      downloadBlob(zipBlob(zipEntries), brandPackZipFilename(kit, base.seed));
    } catch {
      for (const entry of zipEntries) {
        const type = entry.name.endsWith('.json') ? 'application/json' : 'image/png';
        downloadBlob(new Blob([entry.bytes.slice().buffer], { type }), entry.name);
      }
    }
  }

  return { exported, failed, manifest };
}
