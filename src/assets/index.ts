export * from './types.js';
export * from './icons.js';
export * from './patterns.js';
export * from './decals.js';

import { ASSET_DEFINITIONS } from './icons.js';
import { PATTERN_ASSETS } from './patterns.js';
import { DECAL_ASSETS, BADGE_ASSETS } from './decals.js';
import type { VectorAssetDefinition } from './types.js';

export const ALL_ASSETS: VectorAssetDefinition[] = [
  ...ASSET_DEFINITIONS,
  ...PATTERN_ASSETS,
  ...DECAL_ASSETS,
  ...BADGE_ASSETS,
];
