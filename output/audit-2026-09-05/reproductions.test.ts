// Audit witnesses: these assertions document the observed defects, not desired behavior.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/app/app-config.js';
import { applyLookPack, parseLookPack } from '../../src/app/look-import.js';
import { getUsagePreset } from '../../src/app/usage-presets.js';
import { generateScene } from '../../src/generator/generateScene.js';
import { renderSettledExportSvg } from '../../src/renderers/svg/settled-export.js';
import { loadGallery, saveSnapshot } from '../../src/templates/gallery-manager.js';
import { decodeConfigFromUrl, encodeConfigToUrl } from '../../src/templates/url-share.js';
import {
  addCustomPalette,
  createEmptyPalette,
  getPalette,
  resetCustomPalettes,
  updateCustomPalette,
} from '../../src/palettes/palette-manager.js';

describe('Audit 2026-09-05 — reproducible current defects', () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
    vi.stubGlobal('window', { location: { origin: 'https://audit.test', pathname: '/', hash: '' } });
    resetCustomPalettes();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('B1: saving the 25th creation silently drops the first', () => {
    let now = 10_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now++);
    for (let i = 0; i < 25; i++) {
      expect(saveSnapshot(`Creation ${i}`, DEFAULT_CONFIG, '<svg></svg>', DEFAULT_CONFIG)).not.toBeNull();
    }
    const saved = loadGallery(DEFAULT_CONFIG);
    expect(saved).toHaveLength(24);
    expect(saved.find((entry) => entry.name === 'Creation 0')).toBeUndefined();
  });

  it('B2: a shared custom palette falls back to built-in colors in a fresh environment', () => {
    const palette = createEmptyPalette();
    palette.colors.canvasBg = '#123456';
    expect(addCustomPalette(palette)).toBe(true);
    const config = { ...DEFAULT_CONFIG, paletteId: palette.id };
    const link = encodeConfigToUrl(config, { defaults: DEFAULT_CONFIG });
    expect(link).not.toBeNull();
    const json = decodeURIComponent(atob(link!.split('#')[1]!));
    expect(json).not.toContain('#123456');
    resetCustomPalettes();
    window.location.hash = new URL(link!).hash;
    const imported = decodeConfigFromUrl(DEFAULT_CONFIG)!;
    expect(imported).not.toBeNull();
    expect(getPalette(imported.paletteId).colors.canvasBg).not.toBe('#123456');
  });

  it('B3: malformed visualDepth passes look validation and crashes rendering', () => {
    const look = structuredClone(getUsagePreset('soft-dawn'));
    const parsed = parseLookPack({
      kind: 'pattern-creator-look',
      version: 1,
      look: { ...look, patch: { ...look.patch, visualDepth: {} } },
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error('Unexpected rejection');
    const config = applyLookPack(DEFAULT_CONFIG, parsed.pack).config;
    expect(() => renderSettledExportSvg(generateScene(config), config)).toThrow();
  });

  it('B5: palette editing normalizes incomplete input and removes a typed space immediately', () => {
    const palette = createEmptyPalette();
    expect(addCustomPalette(palette)).toBe(true);
    expect(updateCustomPalette({ ...palette, name: 'Audit ', colors: { ...palette.colors, canvasBg: '#' } })).toBe(
      true,
    );
    expect(getPalette(palette.id).name).toBe('Audit');
    expect(getPalette(palette.id).colors.canvasBg).not.toBe('#');
  });

  it('B6: a stored snapshot retains only the custom palette id and changes when that palette changes', () => {
    const palette = createEmptyPalette();
    palette.colors.canvasBg = '#123456';
    addCustomPalette(palette);
    saveSnapshot('Saved colors', { ...DEFAULT_CONFIG, paletteId: palette.id }, '<svg></svg>', DEFAULT_CONFIG);
    updateCustomPalette({ ...palette, colors: { ...palette.colors, canvasBg: '#abcdef' } });
    const restored = loadGallery(DEFAULT_CONFIG)[0]!;
    expect(getPalette(restored.config.paletteId).colors.canvasBg).toBe('#abcdef');
  });
});
