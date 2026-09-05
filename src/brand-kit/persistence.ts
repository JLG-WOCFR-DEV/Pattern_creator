import type { ColorRole, PaletteSpec } from '../generator/types.js';
import {
  reportPersistFailure,
  safeStorageGet,
  safeStorageSet,
  type StorageWriteResult,
} from '../utils/safe-storage.js';
import { BRAND_KIT_VERSION, type BrandKit, type BrandSemanticRole, type LogoCorner } from './types.js';
import { BRAND_FORMATS } from './formats.js';
import { sanitizeBrandLogo } from './logo.js';

const STORAGE_KEY = 'pattern-creator-brand-kits:v1';

const DEFAULT_BINDINGS: Record<BrandSemanticRole, ColorRole> = {
  primary: 'accentA',
  secondary: 'accentB',
  highlight: 'accentC',
  background: 'canvasBg',
  surface: 'panelBg',
  text: 'foreground',
  muted: 'mutedText',
  warning: 'warning',
};

const COLOR_ROLES = new Set<ColorRole>([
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
]);

const BRAND_ROLE_NAMES = Object.keys(DEFAULT_BINDINGS) as BrandSemanticRole[];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isColorRole(value: unknown): value is ColorRole {
  return typeof value === 'string' && COLOR_ROLES.has(value as ColorRole);
}

function safeText(value: unknown, fallback: string, maxLength: number): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : fallback;
}

function safeColor(value: unknown): string {
  if (typeof value !== 'string') return '#000000';
  const color = value.trim().toLowerCase();
  if (/^#[\da-f]{6}$/u.test(color)) return color;
  if (/^#[\da-f]{3}$/u.test(color)) {
    return `#${color
      .slice(1)
      .split('')
      .map((channel) => channel + channel)
      .join('')}`;
  }
  return '#000000';
}

function normalizeBrandKit(value: unknown): BrandKit | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null;
  const roleBindings = Object.fromEntries(
    BRAND_ROLE_NAMES.map((role) => [
      role,
      isColorRole(value.roleBindings && (value.roleBindings as Record<string, unknown>)[role])
        ? (value.roleBindings as Record<string, ColorRole>)[role]
        : DEFAULT_BINDINGS[role],
    ]),
  ) as Record<BrandSemanticRole, ColorRole>;
  const sourceColors = isRecord(value.colors) ? value.colors : {};
  const colors = Object.fromEntries(BRAND_ROLE_NAMES.map((role) => [role, safeColor(sourceColors[role])])) as Record<
    BrandSemanticRole,
    string
  >;
  const rawLogo = isRecord(value.logo) ? value.logo : null;
  let logo: BrandKit['logo'];
  if (rawLogo && typeof rawLogo.name === 'string' && typeof rawLogo.svg === 'string') {
    try {
      logo = sanitizeBrandLogo(rawLogo.svg, rawLogo.name);
    } catch {
      logo = undefined;
    }
  }
  const logoCorner: LogoCorner =
    value.logoCorner === 'tl' || value.logoCorner === 'tr' || value.logoCorner === 'bl' || value.logoCorner === 'br'
      ? value.logoCorner
      : 'br';
  const formats = Array.isArray(value.formats)
    ? [
        ...new Set(
          value.formats.filter(
            (format): format is keyof typeof BRAND_FORMATS => typeof format === 'string' && format in BRAND_FORMATS,
          ),
        ),
      ]
    : (Object.keys(BRAND_FORMATS) as Array<keyof typeof BRAND_FORMATS>);

  return {
    version: BRAND_KIT_VERSION,
    id: value.id.slice(0, 120),
    name: safeText(value.name, 'Untitled kit', 80),
    paletteId: safeText(value.paletteId, 'monochrome', 120),
    roleBindings,
    colors,
    lockedRoles: Array.isArray(value.lockedRoles) ? [...new Set(value.lockedRoles.filter(isColorRole))] : [],
    ...(logo ? { logo } : {}),
    logoCorner,
    formats,
    updatedAt: typeof value.updatedAt === 'number' && Number.isFinite(value.updatedAt) ? value.updatedAt : 0,
  };
}

export function createBrandKit(palette: PaletteSpec): BrandKit {
  return {
    version: BRAND_KIT_VERSION,
    id: `brand-${Date.now().toString(36)}`,
    name: `${palette.name} brand kit`,
    paletteId: palette.id,
    roleBindings: { ...DEFAULT_BINDINGS },
    colors: Object.fromEntries(
      BRAND_ROLE_NAMES.map((role) => [role, palette.colors[DEFAULT_BINDINGS[role]]]),
    ) as Record<BrandSemanticRole, string>,
    lockedRoles: ['accentA', 'accentB', 'accentC', 'canvasBg', 'panelBg', 'foreground'],
    logoCorner: 'br',
    formats: ['hero', 'social', 'story', 'square'],
    updatedAt: Date.now(),
  };
}

export function loadBrandKits(): BrandKit[] {
  try {
    const stored = safeStorageGet(STORAGE_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    return (Array.isArray(parsed) ? parsed : []).flatMap((kit) => {
      const normalized = normalizeBrandKit(kit);
      return normalized ? [normalized] : [];
    });
  } catch {
    return [];
  }
}

export function saveBrandKit(kit: BrandKit): StorageWriteResult {
  const normalized = normalizeBrandKit({ ...kit, updatedAt: Date.now() });
  if (!normalized) throw new Error('Invalid brand kit.');
  const kits = loadBrandKits().filter((existing) => existing.id !== normalized.id);
  const result = safeStorageSet(STORAGE_KEY, JSON.stringify([...kits, normalized]));
  if (!result.ok) reportPersistFailure(result);
  return result;
}

export function deleteBrandKit(id: string): StorageWriteResult {
  const result = safeStorageSet(STORAGE_KEY, JSON.stringify(loadBrandKits().filter((kit) => kit.id !== id)));
  if (!result.ok) reportPersistFailure(result);
  return result;
}

export function setBrandRoleColor(kit: BrandKit, role: BrandSemanticRole, color: string): BrandKit {
  return { ...kit, colors: { ...kit.colors, [role]: color } };
}

export function applyBrandKitToPalette(kit: BrandKit, palette: PaletteSpec): PaletteSpec {
  const colors = { ...palette.colors };
  for (const role of BRAND_ROLE_NAMES) {
    const paletteRole = kit.roleBindings[role];
    if (kit.lockedRoles.includes(paletteRole)) colors[paletteRole] = kit.colors[role];
  }
  return { ...palette, colors };
}
