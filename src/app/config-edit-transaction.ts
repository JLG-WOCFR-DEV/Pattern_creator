import type { GeneratorConfig } from '../generator/types.js';

const SCENE_GENERATION_KEYS = [
  'seed',
  'canvas',
  'grid',
  'paletteId',
  'resources',
  'composition',
  'lockedPlacements',
  'cellEdits',
  'pixelMotion',
  'artDirectionPresetId',
  'enabledPatterns',
  'patternSet',
  'cellBackground',
  'density',
  'text',
  'uniqueIcons',
  'layers',
] as const satisfies readonly (keyof GeneratorConfig)[];

export interface ConfigEditTransaction {
  readonly active: boolean;
  begin: (baseline: GeneratorConfig) => void;
  cancel: () => GeneratorConfig | null;
  complete: () => GeneratorConfig | null;
}

export interface ConfigEditLifecycle {
  begin: () => void;
  cancel: () => void;
  complete: () => void;
}

/** Records only the first state of a continuous edit so one drag equals one Undo. */
export function createConfigEditTransaction(): ConfigEditTransaction {
  let baseline: GeneratorConfig | null = null;
  const takeBaseline = () => {
    const current = baseline;
    baseline = null;
    return current;
  };

  return {
    get active() {
      return baseline !== null;
    },
    begin(nextBaseline) {
      baseline ??= nextBaseline;
    },
    cancel: takeBaseline,
    complete: takeBaseline,
  };
}

export function requiresSceneRegeneration(previous: GeneratorConfig, next: GeneratorConfig): boolean {
  return SCENE_GENERATION_KEYS.some((key) => previous[key] !== next[key]);
}
