import type { GeneratorConfig } from '../generator/types.js';
import { inferGalleryTags, normalizeGalleryTags, type GalleryTag } from './gallery-tags.js';
import { reportPersistFailure, safeStorageSet } from '../utils/safe-storage.js';
import { normalizeConfig, unwrapConfig } from './config-schema.js';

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
const MAX_SNAPSHOTS = 24;
/** Compressed thumbs stay well under a full scene SVG (R1.3). */
export const GALLERY_THUMB_MAX_CHARS = 24_000;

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
  const collapsed = svg
    .replaceAll(/<!--[\s\S]*?-->/gu, '')
    .replaceAll(/\s+/gu, ' ')
    .trim();
  const prefixed = prefixSvgIds(collapsed, idPrefix);
  if (prefixed.length <= GALLERY_THUMB_MAX_CHARS) return prefixed;

  const withoutDefs = prefixed.replaceAll(/<defs[\s\S]*?<\/defs>/giu, '');
  if (withoutDefs.length <= GALLERY_THUMB_MAX_CHARS) return withoutDefs;

  const viewBox = svg.match(/viewBox="([^"]+)"/u)?.[1] ?? '0 0 160 90';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="160" height="90"><rect width="100%" height="100%" fill="#111"/><text x="50%" y="50%" fill="#888" font-size="14" text-anchor="middle" dominant-baseline="middle">Preview</text></svg>`;
}

function normalizeSnapshot(value: unknown, defaults: GeneratorConfig): GallerySnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<GallerySnapshot>;
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string' || typeof raw.svg !== 'string') return null;
  if (!raw.config || typeof raw.config !== 'object') return null;
  const config = normalizeConfig(unwrapConfig(raw.config), defaults);
  if (!config) return null;
  const tags = normalizeGalleryTags(raw.tags);
  return {
    id: raw.id,
    name: raw.name,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    config,
    svg: raw.svg,
    thumb: typeof raw.thumb === 'string' ? raw.thumb : compressGalleryThumb(raw.svg, raw.id),
    tags: tags.length > 0 ? tags : inferGalleryTags(config),
  };
}

export function loadGallery(defaults: GeneratorConfig): GallerySnapshot[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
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
): GallerySnapshot | null {
  const gallery = loadGallery(defaults);
  const now = Date.now();
  const id = `snap-${now}`;
  const snap: GallerySnapshot = {
    id,
    name: name || `Pattern ${gallery.length + 1}`,
    createdAt: now,
    config,
    svg,
    thumb: compressGalleryThumb(svg, id),
    tags: tags && tags.length > 0 ? [...tags] : inferGalleryTags(config),
  };
  const next = [snap, ...gallery].slice(0, MAX_SNAPSHOTS);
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
  const next = [normalized, ...gallery].slice(0, MAX_SNAPSHOTS);
  return writeGallery(next) ? normalized : null;
}
