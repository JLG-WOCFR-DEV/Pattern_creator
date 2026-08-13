import type { GeneratorConfig } from '../generator/types.js';
import { generateScene } from '../generator/generateScene.js';
import { ensureIconPacksForConfig } from './icon-pack-runtime.js';
import { isRasterBlob } from '../export/raster.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';

export type BatchExportItem = {
  config: GeneratorConfig;
  label: string;
};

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

async function decodeSvg(svg: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

async function rasterizePng(svg: string): Promise<Blob | null> {
  const image = await decodeSvg(svg);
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

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/gu, '-')
      .replaceAll(/(^-|-$)/gu, '') || 'variant'
  );
}

/**
 * Sequentially download PNG rasters for each comparison variant.
 * Returns how many files were successfully triggered.
 */
export async function exportVariantsAsPng(
  items: readonly BatchExportItem[],
  options: {
    delayMs?: number;
    onProgress?: (index: number, total: number, label: string) => void;
  } = {},
): Promise<{ exported: number; failed: string[] }> {
  const delayMs = options.delayMs ?? 280;
  let exported = 0;
  const failed: string[] = [];

  for (let index = 0; index < items.length; index++) {
    const item = items[index]!;
    options.onProgress?.(index + 1, items.length, item.label);
    try {
      await ensureIconPacksForConfig(item.config);
      const scene = generateScene(item.config);
      const svg = renderSettledExportSvg(scene, item.config);
      const blob = await rasterizePng(svg);
      if (!isRasterBlob(blob, 'image/png')) {
        failed.push(item.label);
        continue;
      }
      const seedSlice = item.config.seed.slice(0, 10);
      downloadBlob(blob, `pattern-${slug(item.label)}-${slug(seedSlice)}.png`);
      exported += 1;
      if (index < items.length - 1 && delayMs > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, delayMs));
      }
    } catch {
      failed.push(item.label);
    }
  }

  return { exported, failed };
}
