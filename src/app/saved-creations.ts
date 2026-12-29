import type { GeneratorConfig } from '../generator/types.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import {
  createGalleryThumbnail,
  lightenGallery,
  saveSnapshot,
  type GallerySnapshot,
} from '../templates/gallery-manager.js';
import { DEFAULT_CONFIG } from './app-config.js';
import { generateSceneWithPacks } from './icon-pack-runtime.js';

async function renderCreation(config: GeneratorConfig): Promise<string> {
  return renderSettledExportSvg(await generateSceneWithPacks(config), config);
}

/** Frees the space older saves spend on an SVG their document can render again. */
export function lightenSavedCreations(): Promise<number> {
  return lightenGallery(DEFAULT_CONFIG, { render: renderCreation, thumbnail: createGalleryThumbnail });
}

/** Saves the document in this browser. Returns null when storage refuses it; throws when rendering fails. */
export async function saveCreation(name: string, config: GeneratorConfig): Promise<GallerySnapshot | null> {
  const svg = await renderCreation(config);
  const thumb = await createGalleryThumbnail(svg);
  // Older entries first: a gallery filled by 1.3.0 would otherwise refuse the new creation.
  await lightenSavedCreations();
  return saveSnapshot(name, config, svg, DEFAULT_CONFIG, undefined, thumb);
}
