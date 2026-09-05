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
    /^data:image\/(?:png|webp);base64,[a-z\d+/=]+$/iu.test(value)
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
    const context = canvas.getContext('2d');
    if (!context) return compressGalleryThumb(svg);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const thumb = canvas.toDataURL('image/webp', 0.85);
    return isRasterThumbnail(thumb) ? thumb : compressGalleryThumb(svg);
  } catch {
    return compressGalleryThumb(svg);
  }
}

function normalizeSnapshot(value: unknown, defaults: GeneratorConfig): GallerySnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<GallerySnapshot>;
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string' || typeof raw.svg !== 'string') return null;
  if (!raw.config || typeof raw.config !== 'object') return null;
  const config = normalizeConfig(unwrapConfig(raw.config), defaults);
  if (!config) return null;
  const tags = normalizeGalleryTags(raw.tags);
  const svg = isSafeSvgMarkup(raw.svg) ? raw.svg : fallbackGalleryThumb();
  const thumb = isRasterThumbnail(raw.thumb) ? raw.thumb : compressGalleryThumb(svg, raw.id);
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

export function loadGallery(defaults: GeneratorConfig): GallerySnapshot[] {
  try {
    const data = safeStorageGet(STORAGE_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeSnapshot(item, defaults))
      .filter((item): item is GallerySnapshot => item !== null);
  } catch {
    return [];
  }
}

function writeGallery(next: GallerySnapshot[]): boolean {
  const result = safeStorageSet(STORAGE_KEY, JSON.stringify(next));
  if (!result.ok) {
    reportPersistFailure(result);
    return false;
  }
  return true;
}

export function saveSnapshot(
  name: string,
  config: GeneratorConfig,
  svg: string,
  defaults: GeneratorConfig,
  tags?: readonly GalleryTag[],
  thumb?: string,
): GallerySnapshot | null {
  if (!isSafeSvgMarkup(svg)) return null;
  const gallery = loadGallery(defaults);
  const now = Date.now();
  const id = `snap-${now}-${Math.random().toString(36).slice(2, 10)}`;
  const snap: GallerySnapshot = {
    id,
    name: name || `Pattern ${gallery.length + 1}`,
    createdAt: now,
    config: captureDocument(config),
    svg,
    thumb: isRasterThumbnail(thumb) ? thumb : compressGalleryThumb(svg, id),
    tags: tags && tags.length > 0 ? [...tags] : inferGalleryTags(config),
  };
  const next = [snap, ...gallery];
  return writeGallery(next) ? snap : null;
}

export function deleteSnapshot(id: string, defaults: GeneratorConfig): GallerySnapshot | null {
  const gallery = loadGallery(defaults);
  const removed = gallery.find((snapshot) => snapshot.id === id) ?? null;
  if (!removed) return null;
  return writeGallery(gallery.filter((snapshot) => snapshot.id !== id)) ? removed : null;
}

export function restoreSnapshot(snapshot: GallerySnapshot, defaults: GeneratorConfig): GallerySnapshot | null {
  const gallery = loadGallery(defaults);
  if (gallery.some((item) => item.id === snapshot.id)) {
    return snapshot;
  }
  const normalized = normalizeSnapshot(snapshot, defaults) ?? {
    ...snapshot,
    tags: snapshot.tags?.length ? snapshot.tags : inferGalleryTags(snapshot.config),
  };
  const next = [normalized, ...gallery];
  return writeGallery(next) ? normalized : null;
}
