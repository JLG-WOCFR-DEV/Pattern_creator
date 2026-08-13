import type {
  BackgroundMaterialConfig,
  BackgroundMaterialKind,
  BlendMode,
  GeneratorConfig,
} from '../generator/types.js';

export type MaterialRecipeId = BackgroundMaterialKind;

export type MaterialRecipe = {
  id: MaterialRecipeId;
  name: string;
  description: string;
  material: BackgroundMaterialConfig;
};

function material(
  kind: BackgroundMaterialKind,
  intensity: number,
  scale: number,
  blendMode: BlendMode = 'multiply',
): BackgroundMaterialConfig {
  return { kind, intensity, scale, blendMode };
}

/** Create-panel material chips — maps to backgroundMaterial. */
export const MATERIAL_RECIPES: readonly MaterialRecipe[] = [
  {
    id: 'none',
    name: 'None',
    description: 'Flat canvas colour only.',
    material: material('none', 0.35, 1, 'multiply'),
  },
  {
    id: 'paper',
    name: 'Paper',
    description: 'Soft fibre texture for editorial stills.',
    material: material('paper', 0.38, 1, 'multiply'),
  },
  {
    id: 'fine-noise',
    name: 'Noise',
    description: 'Fine grain for mono and film-like stills.',
    material: material('fine-noise', 0.32, 1, 'multiply'),
  },
  {
    id: 'grid-underlay',
    name: 'Grid',
    description: 'Quiet blueprint / notebook underlay.',
    material: material('grid-underlay', 0.4, 1.05, 'multiply'),
  },
  {
    id: 'dot-screen',
    name: 'Dots',
    description: 'Halftone-style regular dot screen.',
    material: material('dot-screen', 0.28, 1, 'multiply'),
  },
];

export function getMaterialRecipe(id: MaterialRecipeId): MaterialRecipe {
  const recipe = MATERIAL_RECIPES.find((item) => item.id === id);
  if (!recipe) throw new Error(`Unknown material recipe: ${id}`);
  return recipe;
}

export function isMaterialRecipeId(value: string): value is MaterialRecipeId {
  return MATERIAL_RECIPES.some((recipe) => recipe.id === value);
}

export function applyMaterial(config: GeneratorConfig, id: MaterialRecipeId): GeneratorConfig {
  const recipe = getMaterialRecipe(id);
  return {
    ...config,
    backgroundMaterial: structuredClone(recipe.material),
  };
}

/** Best-effort match of current backgroundMaterial to a named recipe. */
export function findMatchingMaterialId(spec: BackgroundMaterialConfig): MaterialRecipeId | undefined {
  return MATERIAL_RECIPES.find(
    (recipe) =>
      recipe.material.kind === spec.kind &&
      Object.is(recipe.material.intensity, spec.intensity) &&
      Object.is(recipe.material.scale, spec.scale) &&
      recipe.material.blendMode === spec.blendMode,
  )?.id;
}

/** Match by kind only (for UI chips when intensity was fine-tuned). */
export function findMaterialKindId(spec: BackgroundMaterialConfig): MaterialRecipeId {
  if (spec.kind === 'none') return 'none';
  return MATERIAL_RECIPES.find((recipe) => recipe.id === spec.kind)?.id ?? 'none';
}

export function materialConfig(
  kind: BackgroundMaterialKind,
  intensity = 0.35,
  scale = 1,
  blendMode: BlendMode = 'multiply',
): BackgroundMaterialConfig {
  return material(kind, intensity, scale, blendMode);
}
