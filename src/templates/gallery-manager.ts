import type { GeneratorConfig } from '../generator/types.js';
import { inferGalleryTags, normalizeGalleryTags, type GalleryTag } from './gallery-tags.js';
import { reportPersistFailure, safeStorageGet, safeStorageSet } from '../utils/safe-storage.js';
import { isSafeSvgMarkup } from '../utils/svg-safety.js';
import { normalizeConfig, unwrapConfig } from './config-schema.js';
import { captureDocument } from './document-resources.js';

export type GallerySnapshot = {
  id: string;
  name: string;
  createdAt: number;
  config: GeneratorConfig;
  /**
   * Empty for current saves: the artwork is rendered from `config`. Only older
   * entries whose document no longer reproduces their SVG still carry it.
   */
  svg: string;
  thumb: string;
  /** Soft tags for filter (legacy snapshots get tags inferred on load). */
  tags: GalleryTag[];
};

const STORAGE_KEY = 'pattern-creator-gallery:v1';
/** Compressed thumbs stay well under a full scene SVG (R1.3). */
export const GALLERY_THUMB_MAX_CHARS = 24_000;

function fallbackGalleryThumb(): string {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90" width="160" height="90"><rect width="100%" height="100%" fill="#111"/><text x="50%" y="50%" fill="#888" font-size="14" text-anchor="middle" dominant-baseline="middle">Preview</text></svg>';
}

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

function prefixSvgIds(svg: string, prefix: string): string {
  const ids = [...svg.matchAll(/\bid="([^"]+)"/gu)].map((match) => match[1]!);
  let result = svg;
  for (const id of ids) {
    const safe = escapeRegExp(id);
    result = result.replaceAll(new RegExp(`id="${safe}"`, 'gu'), `id="${prefix}-${id}"`);
    result = result.replaceAll(new RegExp(`url\\(#${safe}\\)`, 'gu'), `url(#${prefix}-${id})`);
    result = result.replaceAll(new RegExp(`(?:xlink:)?href="#${safe}"`, 'gu'), `href="#${prefix}-${id}"`);
  }
  return result;
}

export function compressGalleryThumb(svg: string, idPrefix = 'gthumb'): string {
  if (!isSafeSvgMarkup(svg)) return fallbackGalleryThumb();
  const collapsed = svg
    .replaceAll(/<!--[\s\S]*?-->/gu, '')
    .replaceAll(/\s+/gu, ' ')
    .trim();
  const prefixed = prefixSvgIds(collapsed, idPrefix);
  // Legacy SVG previews must keep gradients, masks and clips, even on dense scenes.
  return prefixed;
}

export function isRasterThumbnail(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 400_000 &&
    /^data:image\/(?:png|webp|jpeg);base64,[a-z\d+/=]+$/iu.test(value)
  );
}

export async function createGalleryThumbnail(svg: string): Promise<string> {
  if (!isSafeSvgMarkup(svg)) return fallbackGalleryThumb();
  try {
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();
    const ratio = Math.min(320 / image.naturalWidth, 240 / image.naturalHeight, 1);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    // Reading a GPU canvas back can block Chrome for seconds on filtered artwork; the CPU takes milliseconds.
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return compressGalleryThumb(svg);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let thumb = canvas.toDataURL('image/webp', 0.85);
    if (!thumb.startsWith('data:image/webp')) {
      // Safari has no WebP encoder and returns a PNG, several times heavier than a JPEG on dense artwork.
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      thumb = canvas.toDataURL('image/jpeg', 0.85);
    }
    return isRasterThumbnail(thumb) ? thumb : compressGalleryThumb(svg);
  } catch {
    return compressGalleryThumb(svg);
  }
}

function normalizeSnapshot(value: unknown, defaults: GeneratorConfig): GallerySnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<GallerySnapshot>;
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  if (!raw.config || typeof raw.config !== 'object') return null;
  const config = normalizeConfig(unwrapConfig(raw.config), defaults);
  if (!config) return null;
  const tags = normalizeGalleryTags(raw.tags);
  const svg = isSafeSvgMarkup(raw.svg) ? raw.svg : '';
  const thumb = isRasterThumbnail(raw.thumb) ? raw.thumb : compressGalleryThumb(svg || String(raw.thumb), raw.id);
  return {
    id: raw.id,
    name: raw.name,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    config,
    svg,
    thumb,
    tags: tags.length > 0 ? tags : inferGalleryTags(config),
  };
}

/** Entries exactly as stored, so a write never drops one this version cannot read. */
function readStoredGallery(): unknown[] {
  try {
    const parsed: unknown = JSON.parse(safeStorageGet(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function hasId(entry: unknown, id: string): boolean {
  return typeof entry === 'object' && entry !== null && 'id' in entry && entry.id === id;
}

export function loadGallery(defaults: GeneratorConfig): GallerySnapshot[] {
  return readStoredGallery()
    .map((item) => normalizeSnapshot(item, defaults))
    .filter((item): item is GallerySnapshot => item !== null);
}

function writeGallery(next: unknown[]): boolean {
  const result = safeStorageSet(STORAGE_KEY, JSON.stringify(next));
  if (!result.ok) {
    reportPersistFailure(result);
    return false;
  }
  return true;
}

/**
 * Saves the document and its thumbnail. `svg` validates the artwork and backs
 * the thumbnail when no raster one is available; it is not stored, because
 * `config` embeds its palette and motifs and renders the same SVG again.
 */
export function saveSnapshot(
  name: string,
  config: GeneratorConfig,
  svg: string,
  defaults: GeneratorConfig,
  tags?: readonly GalleryTag[],
  thumb?: string,
): GallerySnapshot | null {
  if (!isSafeSvgMarkup(svg)) return null;
  const now = Date.now();
  const id = `snap-${now}-${Math.random().toString(36).slice(2, 10)}`;
  const stored = readStoredGallery();
  const snap: GallerySnapshot = {
    id,
    name: name || `Pattern ${loadGallery(defaults).length + 1}`,
    createdAt: now,
    config: captureDocument(config),
    // Kept as an empty string: 1.3.0 ignores entries without the field.
    svg: '',
    thumb: isRasterThumbnail(thumb) ? thumb : compressGalleryThumb(svg, id),
    tags: tags && tags.length > 0 ? [...tags] : inferGalleryTags(config),
  };
  return writeGallery([snap, ...stored]) ? snap : null;
}

export function deleteSnapshot(id: string, defaults: GeneratorConfig): GallerySnapshot | null {
  const removed = loadGallery(defaults).find((snapshot) => snapshot.id === id) ?? null;
  if (!removed) return null;
  return writeGallery(readStoredGallery().filter((entry) => !hasId(entry, id))) ? removed : null;
}

export function restoreSnapshot(snapshot: GallerySnapshot, defaults: GeneratorConfig): GallerySnapshot | null {
  const stored = readStoredGallery();
  if (stored.some((entry) => hasId(entry, snapshot.id))) return snapshot;
  const normalized = normalizeSnapshot(snapshot, defaults) ?? {
    ...snapshot,
    tags: snapshot.tags?.length ? snapshot.tags : inferGalleryTags(snapshot.config),
  };
  return writeGallery([normalized, ...stored]) ? normalized : null;
}

export type GalleryRenderer = {
  /** The settled export of a document, as `saveSnapshot` receives it. */
  render: (config: GeneratorConfig) => Promise<string>;
  thumbnail: (svg: string) => Promise<string>;
};

/** Entries already found not to reproduce, so each is rendered once per session. */
const keptSvgIds = new Set<string>();

/**
 * Removes the SVG that versions up to 1.3.0 stored with each creation, only
 * when the saved document renders exactly the same SVG again. Everything else
 * is left untouched. All rendering happens first; the gallery is then re-read
 * and replaced in one write, so an interruption or a failure changes nothing
 * and creations added meanwhile are kept. Returns the number of lightened entries.
 */
export async function lightenGallery(defaults: GeneratorConfig, renderer: GalleryRenderer): Promise<number> {
  const heavy = loadGallery(defaults).filter((snapshot) => snapshot.svg && !keptSvgIds.has(snapshot.id));
  const verified = new Map<string, { svg: string; thumb: string }>();
  for (const { id, config, svg, thumb } of heavy) {
    try {
      if ((await renderer.render(config)) === svg) {
        const raster = isRasterThumbnail(thumb) ? thumb : await renderer.thumbnail(svg);
        // Without a raster thumbnail the SVG is still the only preview.
        if (isRasterThumbnail(raster)) {
          verified.set(id, { svg, thumb: raster });
          continue;
        }
      }
    } catch {
      // A document that cannot be rendered keeps its SVG.
    }
    keptSvgIds.add(id);
  }
  if (verified.size === 0) return 0;
  let lightened = 0;
  const next = readStoredGallery().map((entry) => {
    if (typeof entry !== 'object' || entry === null || !('id' in entry) || !('svg' in entry)) return entry;
    const match = verified.get(String(entry.id));
    if (!match || match.svg !== entry.svg) return entry;
    lightened += 1;
    return { ...entry, svg: '', thumb: match.thumb };
  });
  return lightened > 0 && safeStorageSet(STORAGE_KEY, JSON.stringify(next)).ok ? lightened : 0;
}
