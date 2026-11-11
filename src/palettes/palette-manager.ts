import type { ColorRole, PaletteSpec } from '../generator/types.js';
import { reportPersistFailure, safeStorageGet, safeStorageRemove, safeStorageSet } from '../utils/safe-storage.js';
import { sanitizeSvgPaint } from '../utils/svg-safety.js';
import { COLOR_SETS } from './palettes.js';

const STORAGE_KEY = 'pattern-creator-custom-palettes:v1';

export type StoredPalette = PaletteSpec & { isBuiltIn?: boolean };

const BUILT_IN_IDS = new Set(COLOR_SETS.map((p) => p.id));
const COLOR_ROLES: ColorRole[] = [
  'canvasBg',
  'panelBg',
  'panelBgAlt',
  'foreground',
  'mutedText',
  'accentA',
  'accentB',
  'accentC',
  'warning',
  'line',
  'shadow',
  'glow',
];
let customPaletteCache: PaletteSpec[] | null = null;

export function normalizePalette(value: unknown, allowBuiltIn = false): PaletteSpec | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const source = value as Partial<PaletteSpec>;
  if (typeof source.id !== 'string' || typeof source.name !== 'string' || !source.colors) return null;
  const id = source.id.replaceAll(/[^a-z0-9:_-]/giu, '-').slice(0, 128);
  if (!id || (!allowBuiltIn && BUILT_IN_IDS.has(id))) return null;
  const colors = Object.fromEntries(
    COLOR_ROLES.map((role) => [role, sanitizeSvgPaint(source.colors?.[role], COLOR_SETS[0]!.colors[role])]),
  ) as Record<ColorRole, string>;
  return { id, name: source.name.trim().slice(0, 120) || 'Untitled palette', colors };
}

export function loadCustomPalettes(): PaletteSpec[] {
  if (customPaletteCache) return customPaletteCache;
  try {
    const data = safeStorageGet(STORAGE_KEY);
    if (!data) {
      customPaletteCache = [];
      return customPaletteCache;
    }
    const parsed: unknown = JSON.parse(data);
    customPaletteCache = Array.isArray(parsed)
      ? parsed
          .map((palette) => normalizePalette(palette))
          .filter((palette): palette is PaletteSpec => palette !== null)
          .slice(-200)
      : [];
    return customPaletteCache;
  } catch {
    customPaletteCache = [];
    return [];
  }
}

function saveCustomPalettes(palettes: PaletteSpec[]): boolean {
  const result = safeStorageSet(STORAGE_KEY, JSON.stringify(palettes));
  reportPersistFailure(result);
  if (!result.ok) return false;
  customPaletteCache = palettes;
  return true;
}

export function getAllPalettes(): StoredPalette[] {
  return [
    ...COLOR_SETS.map((p) => ({ ...p, isBuiltIn: true })),
    ...loadCustomPalettes().map((p) => ({ ...p, isBuiltIn: false })),
  ];
}

export function isBuiltInPalette(id: string): boolean {
  return BUILT_IN_IDS.has(id);
}

export function getPaletteById(id: string): PaletteSpec | undefined {
  return getAllPalettes().find((p) => p.id === id);
}

export function getPalette(id: string): PaletteSpec {
  return getPaletteById(id) ?? COLOR_SETS[0]!;
}

export function addCustomPalette(palette: PaletteSpec): boolean {
  const normalized = normalizePalette(palette);
  if (!normalized) return false;
  const palettes = loadCustomPalettes().filter((p) => p.id !== normalized.id);
  palettes.push(normalized);
  return saveCustomPalettes(palettes);
}

export function updateCustomPalette(palette: PaletteSpec): boolean {
  if (isBuiltInPalette(palette.id)) {
    throw new Error('Cannot edit built-in palette directly. Duplicate it first.');
  }
  const normalized = normalizePalette(palette);
  if (!normalized) return false;
  const palettes = loadCustomPalettes().filter((p) => p.id !== normalized.id);
  palettes.push(normalized);
  return saveCustomPalettes(palettes);
}

export function deleteCustomPalette(id: string): boolean {
  if (isBuiltInPalette(id)) return false;
  const palettes = loadCustomPalettes().filter((p) => p.id !== id);
  return saveCustomPalettes(palettes);
}

/** Forget the in-memory list so the next read sees changes made by another tab. */
export function invalidateCustomPaletteCache(): void {
  customPaletteCache = null;
}

export function resetCustomPalettes(): boolean {
  const result = safeStorageRemove(STORAGE_KEY);
  reportPersistFailure(result);
  if (!result.ok) return false;
  customPaletteCache = [];
  return true;
}

export function duplicatePalette(palette: PaletteSpec): PaletteSpec {
  return {
    ...palette,
    id: `${palette.id}-copy-${Date.now()}`,
    name: `${palette.name} (Copy)`,
  };
}

export function createEmptyPalette(): PaletteSpec {
  return {
    id: `custom-${Date.now()}`,
    name: 'New Palette',
    colors: {
      canvasBg: '#0a0a0a',
      panelBg: '#111111',
      panelBgAlt: '#1a1a1a',
      foreground: '#ffffff',
      mutedText: '#888888',
      accentA: '#00e5ff',
      accentB: '#ff5a1f',
      accentC: '#c8ff00',
      warning: '#ff3b30',
      line: '#ffffff',
      shadow: '#00000066',
      glow: '#00e5ff66',
    },
  };
}
