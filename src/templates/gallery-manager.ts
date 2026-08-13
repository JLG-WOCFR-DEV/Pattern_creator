import type { GeneratorConfig } from '../generator/types.js';
import { inferGalleryTags, normalizeGalleryTags, type GalleryTag } from '../app/gallery-tags.js';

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

function normalizeSnapshot(value: unknown): GallerySnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<GallerySnapshot>;
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string' || typeof raw.svg !== 'string') return null;
  if (!raw.config || typeof raw.config !== 'object') return null;
  const config = raw.config as GeneratorConfig;
  const tags = normalizeGalleryTags(raw.tags);
  return {
    id: raw.id,
    name: raw.name,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    config,
    svg: raw.svg,
    thumb: typeof raw.thumb === 'string' ? raw.thumb : raw.svg,
    tags: tags.length > 0 ? tags : inferGalleryTags(config),
  };
}

export function loadGallery(): GallerySnapshot[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeSnapshot).filter((item): item is GallerySnapshot => item !== null);
  } catch {
    return [];
  }
}

export function saveSnapshot(
  name: string,
  config: GeneratorConfig,
  svg: string,
  tags?: readonly GalleryTag[],
): GallerySnapshot | null {
  try {
    const gallery = loadGallery();
    const now = Date.now();
    const snap: GallerySnapshot = {
      id: `snap-${now}`,
      name: name || `Pattern ${gallery.length + 1}`,
      createdAt: now,
      config,
      svg,
      thumb: svg,
      tags: tags && tags.length > 0 ? [...tags] : inferGalleryTags(config),
    };
    const next = [snap, ...gallery].slice(0, MAX_SNAPSHOTS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return snap;
  } catch {
    return null;
  }
}

export function deleteSnapshot(id: string): GallerySnapshot | null {
  try {
    const gallery = loadGallery();
    const removed = gallery.find((snapshot) => snapshot.id === id) ?? null;
    if (!removed) return null;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gallery.filter((snapshot) => snapshot.id !== id)));
    return removed;
  } catch {
    return null;
  }
}

export function restoreSnapshot(snapshot: GallerySnapshot): GallerySnapshot | null {
  try {
    const gallery = loadGallery();
    if (gallery.some((item) => item.id === snapshot.id)) {
      return snapshot;
    }
    const normalized = normalizeSnapshot(snapshot) ?? {
      ...snapshot,
      tags: snapshot.tags?.length ? snapshot.tags : inferGalleryTags(snapshot.config),
    };
    const next = [normalized, ...gallery].slice(0, MAX_SNAPSHOTS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return normalized;
  } catch {
    return null;
  }
}
