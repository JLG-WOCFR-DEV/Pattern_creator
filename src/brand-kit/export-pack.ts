import type { GeneratorConfig } from '../generator/types.js';
import { generateScene } from '../generator/generateScene.js';
import { getCanvasForBrandFormat } from './formats.js';
import type { BrandFormatId, BrandKit, BrandPackFileEntry, BrandPackManifest } from './types.js';
import { BRAND_PACK_MANIFEST_KIND, BRAND_PACK_MANIFEST_VERSION } from './types.js';
import { injectBrandLogoMark, type LogoPlacement } from './logo-placement.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { BrandPackPreparationError } from './export-pack-errors.js';
import type { BrandPackArchiveError, BrandPackExportError, BrandPackRenderError } from './export-pack-errors.js';

/** PNG raster scale used by brand pack exports (matches single PNG export). */
export const BRAND_PACK_RASTER_SCALE = 2;

export type BrandPackItem = {
  formatId: BrandFormatId;
  label: string;
  config: GeneratorConfig;
  filename: string;
};

export type BrandPackExportOptions = {
  signal?: AbortSignal;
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

export type CompletedBrandPackExport = {
  status: 'completed';
  exported: number;
  failed: string[];
  errors: BrandPackRenderError[];
  manifest: BrandPackManifest;
  delivery: 'zip' | 'files' | 'none';
  archiveError?: BrandPackArchiveError;
};

export type BrandPackExportResult =
  | CompletedBrandPackExport
  | { status: 'cancelled' }
  | { status: 'failed'; error: BrandPackExportError };

/** One ZIP of PNGs + sidecar JSON. Effect and browser adapters load only on export. */
export async function exportBrandPackPngs(
  base: GeneratorConfig,
  kit: BrandKit,
  options: BrandPackExportOptions = {},
): Promise<BrandPackExportResult> {
  if (options.signal?.aborted) return { status: 'cancelled' };
  const { signal } = options;
  let stopWaiting: (() => void) | undefined;
  try {
    // Freeze the document before loading the exporter or starting asynchronous rendering.
    const document = structuredClone(base);
    const brand = structuredClone(kit);
    const settings = {
      ...options,
      formatIds: options.formatIds ? [...options.formatIds] : undefined,
      logoPlacement: options.logoPlacement ? { ...options.logoPlacement } : undefined,
    };
    const loading = import('./export-pack-effect.js');
    const exporter = signal
      ? await Promise.race([
          loading,
          new Promise<null>((resolve) => {
            stopWaiting = () => resolve(null);
            signal.addEventListener('abort', stopWaiting, { once: true });
            if (signal.aborted) stopWaiting();
          }),
        ])
      : await loading;
    if (!exporter || signal?.aborted) return { status: 'cancelled' };
    return await exporter.runBrandPackExport(document, brand, settings);
  } catch (cause) {
    return signal?.aborted
      ? { status: 'cancelled' }
      : { status: 'failed', error: new BrandPackPreparationError(cause) };
  } finally {
    if (stopWaiting) signal?.removeEventListener('abort', stopWaiting);
  }
}
