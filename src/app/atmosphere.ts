import type { BlendMode, GeneratorConfig, GradientSpec, VisualDepthConfig } from '../generator/types.js';

/** One-click atmosphere recipes for the Create panel (map to visualDepth). */
export type AtmosphereId = 'none' | 'soft-wash' | 'vignette' | 'glow' | 'sunset-cast';

export type AtmosphereRecipe = {
  id: AtmosphereId;
  name: string;
  description: string;
  visualDepth: VisualDepthConfig;
};

function depth(
  gradient: { enabled: boolean; spec: GradientSpec; opacity: number },
  options: {
    blend?: BlendMode;
    blockShadow?: VisualDepthConfig['blockShadow'];
    textShadow?: VisualDepthConfig['textShadow'];
  } = {},
): VisualDepthConfig {
  return {
    gradientOverlay: gradient,
    globalBlendMode: options.blend ?? 'normal',
    blockShadow: options.blockShadow ?? { enabled: false, dx: 0, dy: 2, blur: 6, color: '#00000066' },
    textShadow: options.textShadow ?? { enabled: false, dx: 0, dy: 1, blur: 3, color: '#00000044' },
  };
}

/**
 * Atmosphere recipes only set gradientOverlay + globalBlendMode for that overlay rect.
 * globalBlendMode must NOT cascade onto pattern layers (that blacked out soft-wash / vignette / sunset).
 *
 * Soft wash / sunset use palette-agnostic hex for the wash so monochrome (black accents)
 * still reads as a coloured atmosphere rather than a black veil.
 */
export const ATMOSPHERE_RECIPES: readonly AtmosphereRecipe[] = [
  {
    id: 'none',
    name: 'None',
    description: 'Flat canvas — no overlay atmosphere.',
    visualDepth: depth({
      enabled: false,
      opacity: 0.3,
      spec: {
        type: 'linear',
        angle: 180,
        stops: [
          { color: 'accentA', offset: 0 },
          { color: 'transparent', offset: 1 },
        ],
      },
    }),
  },
  {
    id: 'soft-wash',
    name: 'Soft wash',
    description: 'Gentle top-to-bottom tint for product heroes.',
    visualDepth: depth(
      {
        enabled: true,
        opacity: 0.28,
        spec: {
          type: 'linear',
          angle: 180,
          stops: [
            // Cool wash that stays visible on monochrome and dark palettes.
            { color: '#93c5fd', offset: 0 },
            { color: 'transparent', offset: 0.78 },
          ],
        },
      },
      {
        blend: 'soft-light',
        blockShadow: { enabled: true, dx: 0, dy: 3, blur: 10, color: '#00000022' },
      },
    ),
  },
  {
    id: 'vignette',
    name: 'Vignette',
    description: 'Radial focus toward the centre of the composition.',
    visualDepth: depth(
      {
        enabled: true,
        // Low opacity: multiply black edges only — not a full black sheet.
        opacity: 0.42,
        spec: {
          type: 'radial',
          angle: 0,
          stops: [
            { color: 'transparent', offset: 0.42 },
            { color: 'transparent', offset: 0.62 },
            // Explicit near-black edge (not canvasBg, which is white on mono and useless).
            { color: '#0a0a0a', offset: 1 },
          ],
        },
      },
      { blend: 'multiply' },
    ),
  },
  {
    id: 'glow',
    name: 'Glow',
    description: 'Soft centre bloom for dark social frames.',
    visualDepth: depth(
      {
        enabled: true,
        opacity: 0.32,
        spec: {
          type: 'radial',
          angle: 0,
          stops: [
            { color: '#fde68a', offset: 0 },
            { color: 'transparent', offset: 0.82 },
          ],
        },
      },
      {
        blend: 'screen',
        blockShadow: { enabled: true, dx: 0, dy: 0, blur: 14, color: '#ffffff22' },
      },
    ),
  },
  {
    id: 'sunset-cast',
    name: 'Sunset',
    description: 'Warm diagonal cast for stories and posters.',
    visualDepth: depth(
      {
        enabled: true,
        opacity: 0.34,
        spec: {
          type: 'linear',
          angle: 135,
          stops: [
            { color: '#fb7185', offset: 0 },
            { color: '#fdba74', offset: 0.48 },
            { color: 'transparent', offset: 1 },
          ],
        },
      },
      { blend: 'soft-light' },
    ),
  },
];

export function getAtmosphereRecipe(id: AtmosphereId): AtmosphereRecipe {
  return ATMOSPHERE_RECIPES.find((recipe) => recipe.id === id) ?? ATMOSPHERE_RECIPES[0]!;
}

export function isAtmosphereId(value: string): value is AtmosphereId {
  return ATMOSPHERE_RECIPES.some((recipe) => recipe.id === value);
}

function stopsEqual(a: GradientSpec['stops'], b: GradientSpec['stops']): boolean {
  if (a.length !== b.length) return false;
  return a.every((stop, index) => stop.color === b[index]?.color && Object.is(stop.offset, b[index]?.offset));
}

/**
 * Chip selection for Create. Look-authored washes that do not clone a recipe
 * are `custom` — never fall back to None while an overlay is enabled.
 */
export type AtmosphereChipId = AtmosphereId | 'custom';

export function resolveAtmosphereChip(visualDepth: VisualDepthConfig): AtmosphereChipId {
  const match = findMatchingAtmosphereId(visualDepth);
  if (match) return match;
  return visualDepth.gradientOverlay.enabled ? 'custom' : 'none';
}

/** Best-effort match of current visualDepth to a named atmosphere. */
export function findMatchingAtmosphereId(visualDepth: VisualDepthConfig): AtmosphereId | undefined {
  for (const recipe of ATMOSPHERE_RECIPES) {
    const target = recipe.visualDepth;
    if (visualDepth.gradientOverlay.enabled !== target.gradientOverlay.enabled) continue;
    if (!visualDepth.gradientOverlay.enabled && !target.gradientOverlay.enabled) {
      if (recipe.id === 'none') return 'none';
      continue;
    }
    if (visualDepth.globalBlendMode !== target.globalBlendMode) continue;
    if (!Object.is(visualDepth.gradientOverlay.opacity, target.gradientOverlay.opacity)) continue;
    if (visualDepth.gradientOverlay.spec.type !== target.gradientOverlay.spec.type) continue;
    if (visualDepth.gradientOverlay.spec.angle !== target.gradientOverlay.spec.angle) continue;
    if (!stopsEqual(visualDepth.gradientOverlay.spec.stops, target.gradientOverlay.spec.stops)) continue;
    return recipe.id;
  }
  return undefined;
}

export function applyAtmosphere(config: GeneratorConfig, atmosphereId: AtmosphereId): GeneratorConfig {
  const recipe = getAtmosphereRecipe(atmosphereId);
  return {
    ...config,
    visualDepth: structuredClone(recipe.visualDepth),
  };
}
