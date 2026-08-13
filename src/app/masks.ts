import type { GeneratorConfig, MaskOverlayConfig, MaskOverlayKind } from '../generator/types.js';

export type MaskRecipeId = MaskOverlayKind;

export type MaskRecipe = {
  id: MaskRecipeId;
  name: string;
  description: string;
  mask: MaskOverlayConfig;
};

function mask(kind: MaskOverlayKind, intensity: number, feather: number, radiusRatio = 0.06): MaskOverlayConfig {
  return { kind, intensity, feather, radiusRatio };
}

/** Create-panel frame / mask chips — maps to maskOverlay. */
export const MASK_RECIPES: readonly MaskRecipe[] = [
  {
    id: 'none',
    name: 'None',
    description: 'No edge darkening or soft frame.',
    mask: mask('none', 0.45, 0.55),
  },
  {
    id: 'vignette',
    name: 'Vignette',
    description: 'Classic soft edge falloff for portraits and stills.',
    mask: mask('vignette', 0.5, 0.6),
  },
  {
    id: 'radial-soft',
    name: 'Glow focus',
    description: 'Tighter centre clear zone — focus on the middle of the canvas.',
    mask: mask('radial-soft', 0.55, 0.4),
  },
  {
    id: 'rounded-frame',
    name: 'Frame',
    description: 'Rounded soft matte around the composition.',
    mask: mask('rounded-frame', 0.48, 0.35, 0.08),
  },
];

export function getMaskRecipe(id: MaskRecipeId): MaskRecipe {
  const recipe = MASK_RECIPES.find((item) => item.id === id);
  if (!recipe) throw new Error(`Unknown mask recipe: ${id}`);
  return recipe;
}

export function isMaskRecipeId(value: string): value is MaskRecipeId {
  return MASK_RECIPES.some((recipe) => recipe.id === value);
}

export function applyMask(config: GeneratorConfig, id: MaskRecipeId): GeneratorConfig {
  return {
    ...config,
    maskOverlay: structuredClone(getMaskRecipe(id).mask),
  };
}

export function findMaskKindId(maskOverlay: MaskOverlayConfig): MaskRecipeId {
  if (maskOverlay.kind === 'none') return 'none';
  return MASK_RECIPES.find((recipe) => recipe.id === maskOverlay.kind)?.id ?? 'none';
}

export function maskConfig(
  kind: MaskOverlayKind,
  intensity = 0.45,
  feather = 0.55,
  radiusRatio = 0.06,
): MaskOverlayConfig {
  return mask(kind, intensity, feather, radiusRatio);
}
