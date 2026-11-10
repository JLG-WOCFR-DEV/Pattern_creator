import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import {
  KEEP_LOOK_PALETTE_KEY,
  lookApplicationLocks,
  loadKeepLookPalette,
  saveKeepLookPalette,
} from '../app/look-palette-preference.js';
import {
  applyUsagePreset,
  createFirstVisitConfig,
  findMatchingUsagePresetId,
  FIRST_VISIT_LOOK_ID,
  getUsagePreset,
  USAGE_PRESETS,
} from '../app/usage-presets.js';
import type { GeneratorConfig } from '../generator/types.js';
import { generateScene } from '../generator/generateScene.js';
import { getPalette, getPaletteById, isBuiltInPalette, resetCustomPalettes } from '../palettes/palette-manager.js';
import { COLOR_SETS } from '../palettes/palettes.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { CONFIG_STORAGE_KEY, loadConfig } from '../templates/config-persistence.js';
import { parseProjectFile } from '../templates/project-file.js';
import { decodeConfigFromUrl } from '../templates/url-share.js';
import { contrastRatio } from '../utils/contrast.js';
import fixtureFile from './fixtures/documents-1.3.0.json';

/** Palettes that existed in 1.3.0; anything else in COLOR_SETS was added for the looks. */
const PALETTES_1_3_0 = [
  'monochrome',
  'marathon-acid-terminal',
  'tau-ceti-fog',
  'ag-league-poster',
  'anti-gravity-archive',
  'corporate-hazard-black',
  'night-race-neon',
  'cyber-sunset',
  'arctic-ops',
];
const NEW_PALETTES = COLOR_SETS.filter((palette) => !PALETTES_1_3_0.includes(palette.id));
/** Roles the generator paints icons with, and the cell backgrounds they sit on. */
const ICON_ROLES = ['foreground', 'accentA', 'accentB', 'accentC'] as const;
const ICON_BACKGROUNDS = ['panelBg', 'panelBgAlt'] as const;

let storage: Map<string, string>;
beforeEach(() => {
  storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal('window', {
    location: { origin: 'https://studio.test', pathname: '/', hash: '', search: '' },
    history: { replaceState() {} },
  });
  resetCustomPalettes();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('look palettes', () => {
  it('gives every look its own built-in palette and keeps Mono monochrome', () => {
    const ids = USAGE_PRESETS.map((preset) => preset.paletteId);
    for (const id of ids) expect(id && isBuiltInPalette(id)).toBe(true);
    expect(new Set(ids).size).toBe(USAGE_PRESETS.length);
    expect(getUsagePreset('mono-studio').paletteId).toBe('monochrome');
    for (const preset of USAGE_PRESETS.filter((look) => look.id !== 'mono-studio'))
      expect(preset.paletteId).not.toBe('monochrome');
  });

  it('matches the moods promised by the look descriptions', () => {
    expect(getUsagePreset('soft-dawn').paletteId).toBe('pastel-morning');
    expect(getUsagePreset('neon-night').paletteId).toBe('night-race-neon');
    expect(getUsagePreset('sunset-story').paletteId).toBe('warm-dusk');
    expect(getUsagePreset('mint-seamless').paletteId).toBe('fresh-mint');
    expect(getUsagePreset('paper-grid').paletteId).toBe('ink-paper');
    expect(getUsagePreset('glass-hud').paletteId).toBe('frosted-glass');
  });

  it('applies the suggested palette and its document resource in the same config', () => {
    const source = structuredClone(DEFAULT_CONFIG);
    const result = applyUsagePreset(source, 'neon-night');
    expect(result.config.paletteId).toBe('night-race-neon');
    expect(result.config.resources?.palette).toEqual(getPalette('night-race-neon'));
    // Empty cells show the canvas background, so it follows the palette or the look stays dark.
    expect(result.config.canvas.background).toBe(getPalette('night-race-neon').colors.canvasBg);
    expect(result.appliedFields).toContain('paletteId');
    expect(generateScene(result.config).palette.id).toBe('night-race-neon');
    expect(source).toEqual(DEFAULT_CONFIG);
  });

  it('sets the matching background even when the palette is already the suggested one', () => {
    const base: GeneratorConfig = {
      ...applyUsagePreset(DEFAULT_CONFIG, 'soft-dawn').config,
      paletteId: 'warm-dusk',
      resources: { palette: getPalette('warm-dusk'), icons: [] },
    };
    const result = applyUsagePreset(base, 'sunset-story');
    expect(result.config.paletteId).toBe('warm-dusk');
    expect(result.config.canvas.background).toBe(getPalette('warm-dusk').colors.canvasBg);
  });

  it('keeps the current palette and imported icons when the palette is locked', () => {
    const base: GeneratorConfig = {
      ...DEFAULT_CONFIG,
      paletteId: 'cyber-sunset',
      resources: { palette: getPalette('cyber-sunset'), icons: [] },
    };
    const result = applyUsagePreset(base, 'paper-grid', { lockedFields: ['paletteId'] });
    expect(result.config.paletteId).toBe('cyber-sunset');
    expect(result.config.resources).toBe(base.resources);
    expect(result.config.canvas.background).toBe(base.canvas.background);
    expect(result.skippedFields).toContain('paletteId');
    expect(findMatchingUsagePresetId(result.config)).toBe('paper-grid');
  });

  it('stores "Keep current palette" as a local preference that is off by default', () => {
    expect(loadKeepLookPalette()).toBe(false);
    expect(lookApplicationLocks(false)).toEqual([]);
    saveKeepLookPalette(true);
    expect(storage.get(KEEP_LOOK_PALETTE_KEY)).toBe('1');
    expect(loadKeepLookPalette()).toBe(true);
    expect(lookApplicationLocks(true)).toEqual(['paletteId']);
    saveKeepLookPalette(false);
    expect(loadKeepLookPalette()).toBe(false);
  });

  it('applies the toggle independently of the Generate palette lock', () => {
    // The Generate lock is on by default; it must not stop a look from recolouring.
    const generateLocked: GeneratorConfig = {
      ...DEFAULT_CONFIG,
      generationLocks: { format: true, palette: true, patterns: true, placement: false },
    };
    const recoloured = applyUsagePreset(generateLocked, 'sunset-story', { lockedFields: lookApplicationLocks(false) });
    expect(recoloured.config.paletteId).toBe('warm-dusk');
    expect(recoloured.config.generationLocks).toEqual(generateLocked.generationLocks);
    const kept = applyUsagePreset(generateLocked, 'sunset-story', { lockedFields: lookApplicationLocks(true) });
    expect(kept.config.paletteId).toBe('monochrome');
  });

  it('keeps a look selected when only the palette differs', () => {
    const look = applyUsagePreset(DEFAULT_CONFIG, 'glass-hud').config;
    expect(findMatchingUsagePresetId({ ...look, paletteId: 'monochrome', resources: undefined })).toBe('glass-hud');
  });

  it('registers new palettes with WCAG AA icon and text contrast', () => {
    expect(NEW_PALETTES.length).toBeGreaterThan(0);
    for (const palette of NEW_PALETTES) {
      expect(getPaletteById(palette.id)?.colors).toEqual(palette.colors);
      for (const role of ICON_ROLES) {
        for (const background of ICON_BACKGROUNDS) {
          const ratio = contrastRatio(palette.colors[role], palette.colors[background]);
          expect(ratio, `${palette.id} ${role} on ${background}`).toBeGreaterThanOrEqual(3);
        }
      }
      for (const background of ['panelBg', 'panelBgAlt', 'canvasBg'] as const) {
        const ratio = contrastRatio(palette.colors.foreground, palette.colors[background]);
        expect(ratio, `${palette.id} foreground text on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('starts a first visit on a coloured look', () => {
    const first = createFirstVisitConfig(DEFAULT_CONFIG);
    expect(FIRST_VISIT_LOOK_ID).toBe('soft-dawn');
    expect(findMatchingUsagePresetId(first)).toBe('soft-dawn');
    expect(first.paletteId).toBe('pastel-morning');
    expect(generateScene(first).palette.colors.panelBg).not.toBe(getPalette('monochrome').colors.panelBg);
    // The share/import baseline stays monochrome, so 1.3.0 links that omitted the palette are unchanged.
    expect(DEFAULT_CONFIG.paletteId).toBe('monochrome');
  });
});

type Expected = { paletteId: string; lookId: string | null; configSha256: string; svgSha256: string };
type Fixture = {
  shareHash: string;
  projectFile: string;
  draft: string;
  expected: { share: Expected; project: Expected; draft: Expected };
};
/** Generated by the 1.3.0 code (3be7f81); see fixtures/README.md. */
const fixtures = fixtureFile as { documents: Record<string, Fixture> };
async function sha(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
const observe = async (config: GeneratorConfig): Promise<Expected> => ({
  paletteId: config.paletteId,
  lookId: findMatchingUsagePresetId(config) ?? null,
  configSha256: await sha(JSON.stringify(config)),
  svgSha256: await sha(renderSettledExportSvg(generateScene(config), config)),
});

describe('1.3.0 documents reopen unchanged', () => {
  for (const [name, fixture] of Object.entries(fixtures.documents)) {
    it(`${name}: shared link`, async () => {
      (window as unknown as { location: { hash: string } }).location.hash = `#${fixture.shareHash}`;
      expect(await observe(decodeConfigFromUrl(DEFAULT_CONFIG)!)).toEqual(fixture.expected.share);
    });
    it(`${name}: project file`, async () => {
      const { config } = parseProjectFile(fixture.projectFile, DEFAULT_CONFIG);
      expect(await observe(config)).toEqual(fixture.expected.project);
    });
    it(`${name}: stored draft`, async () => {
      storage.set(CONFIG_STORAGE_KEY, fixture.draft);
      expect(await observe(loadConfig(DEFAULT_CONFIG)!)).toEqual(fixture.expected.draft);
    });
  }
});
