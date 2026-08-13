import type { GeneratorConfig } from '../generator/types.js';

/** Snapshot of look layers that Flat preview temporarily clears. */
export type LookDepthSnapshot = {
  visualDepth: GeneratorConfig['visualDepth'];
  backgroundMaterial: GeneratorConfig['backgroundMaterial'];
  maskOverlay: GeneratorConfig['maskOverlay'];
};

export function captureLookDepth(config: GeneratorConfig): LookDepthSnapshot {
  return {
    visualDepth: structuredClone(config.visualDepth),
    backgroundMaterial: structuredClone(config.backgroundMaterial),
    maskOverlay: structuredClone(config.maskOverlay),
  };
}

/** Disable atmosphere gradient, material, and frame — patterns stay intact. */
export function flattenLook(config: GeneratorConfig): GeneratorConfig {
  return {
    ...config,
    visualDepth: {
      ...config.visualDepth,
      gradientOverlay: {
        ...config.visualDepth.gradientOverlay,
        enabled: false,
      },
    },
    backgroundMaterial: {
      ...config.backgroundMaterial,
      kind: 'none',
    },
    maskOverlay: {
      ...config.maskOverlay,
      kind: 'none',
    },
  };
}

export function restoreLookDepth(config: GeneratorConfig, snapshot: LookDepthSnapshot): GeneratorConfig {
  return {
    ...config,
    visualDepth: structuredClone(snapshot.visualDepth),
    backgroundMaterial: structuredClone(snapshot.backgroundMaterial),
    maskOverlay: structuredClone(snapshot.maskOverlay),
  };
}

/** True when look depth layers are already fully flat. */
export function isLookFlat(config: GeneratorConfig): boolean {
  return (
    !config.visualDepth.gradientOverlay.enabled &&
    config.backgroundMaterial.kind === 'none' &&
    config.maskOverlay.kind === 'none'
  );
}
