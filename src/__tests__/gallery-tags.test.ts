import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { applyUsagePreset } from '../app/usage-presets.js';
import { GALLERY_TAGS, inferGalleryTags, normalizeGalleryTags } from '../templates/gallery-tags.js';

describe('gallery tags', () => {
  it('exposes the six filter tags', () => {
    expect(GALLERY_TAGS).toEqual(['hero', 'social', 'story', 'tile', 'motion', 'custom']);
  });

  it('infers tile + motion from seamless texture look', () => {
    const { config } = applyUsagePreset(DEFAULT_CONFIG, 'seamless-texture');
    const tags = inferGalleryTags(config);
    expect(tags).toContain('tile');
  });

  it('infers story for tall canvas', () => {
    const { config } = applyUsagePreset(DEFAULT_CONFIG, 'story');
    expect(inferGalleryTags(config)).toContain('story');
  });

  it('normalizes unknown tags away', () => {
    expect(normalizeGalleryTags(['hero', 'nope', 3, 'motion'])).toEqual(['hero', 'motion']);
  });
});
