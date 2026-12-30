import {
  LUCIDE_GROUP_LOADERS,
  LUCIDE_ICON_COUNT,
  LUCIDE_ICON_NAMES,
  loadLucideTags,
} from './lucide-loader-manifest.js';
import { createGroupedLazyPack, registerIconPack } from './icon-packs.js';

export const LUCIDE_PACK = createGroupedLazyPack(
  'lucide',
  'Lucide Icons',
  LUCIDE_ICON_COUNT,
  LUCIDE_ICON_NAMES,
  LUCIDE_GROUP_LOADERS,
  loadLucideTags,
);

registerIconPack(LUCIDE_PACK);
