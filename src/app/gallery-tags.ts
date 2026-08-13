import type { GeneratorConfig } from '../generator/types.js';

export const GALLERY_TAGS = ['hero', 'social', 'story', 'tile', 'motion', 'custom'] as const;
export type GalleryTag = (typeof GALLERY_TAGS)[number];

export function isGalleryTag(value: string): value is GalleryTag {
  return (GALLERY_TAGS as readonly string[]).includes(value);
}

/** Infer tags from the saved config so filters work without manual tagging. */
export function inferGalleryTags(config: GeneratorConfig): GalleryTag[] {
  const tags = new Set<GalleryTag>();
  if (config.seamless.enabled) tags.add('tile');
  if (config.canvas.aspectRatio === '16:9' || (config.canvas.width >= 1400 && config.canvas.height <= 1000)) {
    tags.add('hero');
  }
  if (config.canvas.aspectRatio === '1:1' || Math.abs(config.canvas.width - config.canvas.height) < 8) {
    tags.add('social');
  }
  if (config.canvas.aspectRatio === '9:16' || config.canvas.height > config.canvas.width * 1.3) {
    tags.add('story');
  }
  if (config.animation.mode === 'loop' || config.motion.loop.mode !== 'none' || config.motion.reveal.intensity >= 0.7) {
    tags.add('motion');
  }
  if (tags.size === 0) tags.add('custom');
  return [...tags];
}

export function normalizeGalleryTags(value: unknown): GalleryTag[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is GalleryTag => typeof item === 'string' && isGalleryTag(item)))];
}
