import type { DocumentResources, GeneratorConfig, PatternDefinition } from '../generator/types.js';
import { getPalette, normalizePalette } from '../palettes/palette-manager.js';
import { getAllPatternDefinitions, getPatternDefinition } from '../patterns/index.js';
import { createCustomPattern } from '../patterns/custom-patterns.js';
import { getImportedIcons, normalizeImportedIcon, type ImportedIcon } from '../utils/svg-parser.js';

export function resolveDocumentPalette(config: GeneratorConfig) {
  return config.resources?.palette.id === config.paletteId ? config.resources.palette : getPalette(config.paletteId);
}

export function resolveDocumentPattern(id: string, resources?: DocumentResources): PatternDefinition | undefined {
  const icon = resources?.icons.find((item) => item.id === id);
  return icon ? createCustomPattern(icon) : getPatternDefinition(id);
}

const isLucide = (id: string) => id.startsWith('lucide-');

/**
 * Lucide icons register one category at a time while browsing, and by name when a creation is reopened.
 * They come last, sorted, so the order never depends on the session: the same seed then picks the same icons.
 */
function sessionIndependentOrder(ids: readonly string[]): string[] {
  return [...ids.filter((id) => !isLucide(id)), ...ids.filter(isLucide).toSorted()];
}

export function resolveDocumentPatterns(config: GeneratorConfig): PatternDefinition[] {
  const definitions = getAllPatternDefinitions();
  const ids = [
    ...new Set([
      ...(config.resources?.patternOrder ?? []),
      ...sessionIndependentOrder(definitions.map((item) => item.id)),
      ...(config.resources?.icons.map((item) => item.id) ?? []),
    ]),
  ];
  const enabled = new Set(config.enabledPatterns);
  return ids
    .filter((id) => enabled.has(id))
    .flatMap((id) => {
      const pattern = resolveDocumentPattern(id, config.resources);
      return pattern ? [pattern] : [];
    });
}

/** Copies resources into the creation; never installs them into the user's library. */
export function captureDocument(config: GeneratorConfig): GeneratorConfig {
  const iconsById = new Map(getImportedIcons().map((icon) => [icon.id, icon]));
  for (const icon of config.resources?.icons ?? []) iconsById.set(icon.id, icon);
  const used = new Set([
    ...config.enabledPatterns,
    ...(config.cellEdits?.flatMap((edit) => [edit.block.patternId, edit.block.overlayPatternId]) ?? []),
  ]);
  const icons = [...iconsById.values()].filter((icon) => used.has(icon.id));
  return {
    ...config,
    resources: structuredClone({
      palette: resolveDocumentPalette(config),
      icons,
      ...(icons.length ? { patternOrder: resolveDocumentPatterns(config).map((pattern) => pattern.id) } : {}),
    }),
  };
}

export function normalizeDocumentResources(value: unknown): DocumentResources | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const palette = normalizePalette(raw.palette, true);
  if (!palette) return undefined;
  const icons = Array.isArray(raw.icons)
    ? raw.icons
        .slice(0, 500)
        .map(normalizeImportedIcon)
        .filter((icon): icon is ImportedIcon => icon !== null)
    : [];
  const patternOrder = Array.isArray(raw.patternOrder)
    ? raw.patternOrder
        .filter((id): id is string => typeof id === 'string' && /^[a-z0-9][a-z0-9:_-]{0,127}$/iu.test(id))
        .slice(0, 5000)
    : undefined;
  return { palette, icons, patternOrder };
}
