import { retryableLazy } from './components/retryable-lazy.js';

/** Surfaces left out of the first download, then fetched while the app is idle so they open at once. */
export const variantComparator = retryableLazy(() =>
  import('./VariantComparator.js').then((module) => module.VariantComparator),
);
export const motionInspector = retryableLazy(() =>
  import('./motion/MotionInspector.js').then((module) => module.MotionInspector),
);
export const advancedPanels = retryableLazy(() =>
  import('./workspace-sidebar/AdvancedPanels.js').then((module) => module.AdvancedPanels),
);
