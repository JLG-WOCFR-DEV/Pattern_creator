import phosphorCategories from './phosphor-categories.json';
import phosphorSystemSvgs from './phosphor-system.json';
import { createEagerPack, registerIconPack } from './icon-packs.js';

const PHOSPHOR_PACK = createEagerPack(
  'phosphor',
  'Phosphor System Icons',
  phosphorSystemSvgs,
  phosphorCategories as Record<string, string[]>,
);

registerIconPack(PHOSPHOR_PACK);

export function loadPhosphorIcons() {
  return PHOSPHOR_PACK.load();
}
