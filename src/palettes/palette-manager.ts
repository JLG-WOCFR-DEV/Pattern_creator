import type { PaletteSpec } from '../generator/types.js';
import { COLOR_SETS } from './palettes.js';

const STORAGE_KEY = 'pattern-creator-custom-palettes:v1';

export type StoredPalette = PaletteSpec & { isBuiltIn?: boolean };

const BUILT_IN_IDS = new Set(COLOR_SETS.map((p) => p.id));

export function loadCustomPalettes(): PaletteSpec[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data) as PaletteSpec[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomPalettes(palettes: PaletteSpec[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(palettes));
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

export function addCustomPalette(palette: PaletteSpec): void {
  const palettes = loadCustomPalettes().filter((p) => p.id !== palette.id);
  palettes.push(palette);
  saveCustomPalettes(palettes);
}

export function updateCustomPalette(palette: PaletteSpec): void {
  if (isBuiltInPalette(palette.id)) {
    throw new Error('Cannot edit built-in palette directly. Duplicate it first.');
  }
  const palettes = loadCustomPalettes().filter((p) => p.id !== palette.id);
  palettes.push(palette);
  saveCustomPalettes(palettes);
}

export function deleteCustomPalette(id: string): void {
  if (isBuiltInPalette(id)) return;
  const palettes = loadCustomPalettes().filter((p) => p.id !== id);
  saveCustomPalettes(palettes);
}

export function resetCustomPalettes(): void {
  localStorage.removeItem(STORAGE_KEY);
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
