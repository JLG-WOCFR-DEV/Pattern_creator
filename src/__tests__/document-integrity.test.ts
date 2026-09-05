import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import {
  addCustomPalette,
  createEmptyPalette,
  resetCustomPalettes,
  updateCustomPalette,
} from '../palettes/palette-manager.js';
import { loadGallery, saveSnapshot } from '../templates/gallery-manager.js';
import { decodeConfigFromUrl, encodeConfigToUrl } from '../templates/url-share.js';
import { saveImportedIcon, type ImportedIcon } from '../utils/svg-parser.js';
import { replaceCustomPatternGroup } from '../patterns/index.js';
import { createCustomPattern } from '../patterns/custom-patterns.js';
import { createProjectFile, parseProjectFile } from '../templates/project-file.js';
import { inferPatternSetFromEnabled } from '../templates/pattern-set.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { CONFIG_STORAGE_KEY, loadConfig, saveConfig, wasConfigRecovered } from '../templates/config-persistence.js';

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  vi.stubGlobal('window', { location: { origin: 'https://studio.test', pathname: '/', hash: '' } });
  resetCustomPalettes();
});
afterEach(() => {
  replaceCustomPatternGroup('document-test', []);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('self-contained creations', () => {
  it('renders identical imported motifs in a project without changing the local registry', () => {
    const icon: ImportedIcon = {
      id: 'custom-audit',
      name: 'Audit mark',
      createdAt: 1,
      viewBox: { width: 24, height: 24 },
      primitives: [{ type: 'path', d: 'M2 2 L22 2 L12 22 Z', fill: 'currentColor' }],
    };
    saveImportedIcon(icon);
    replaceCustomPatternGroup('document-test', [createCustomPattern(icon)]);
    const config = { ...DEFAULT_CONFIG, enabledPatterns: [icon.id], patternSet: inferPatternSetFromEnabled([icon.id]) };
    const expected = renderSettledExportSvg(generateScene(config), config);
    const file = JSON.stringify(createProjectFile(config));
    replaceCustomPatternGroup('document-test', []);
    localStorage.removeItem('pattern-creator-imported-icons:v1');
    const imported = parseProjectFile(file, DEFAULT_CONFIG).config;
    expect(generateScene(imported).blocks.some((block) => block.patternId === icon.id)).toBe(true);
    expect(renderSettledExportSvg(generateScene(imported), imported)).toBe(expected);
    expect(localStorage.getItem('pattern-creator-imported-icons:v1')).toBeNull();
  });

  it('recovers the previous document after corruption without losing its palette', () => {
    const palette = createEmptyPalette();
    palette.colors.canvasBg = '#123456';
    addCustomPalette(palette);
    saveConfig({ ...DEFAULT_CONFIG, seed: 'first', paletteId: palette.id });
    saveConfig({ ...DEFAULT_CONFIG, seed: 'second' });
    localStorage.setItem(CONFIG_STORAGE_KEY, '{incomplete');
    resetCustomPalettes();
    const recovered = loadConfig(DEFAULT_CONFIG)!;
    expect(recovered.seed).toBe('first');
    expect(generateScene(recovered).palette.colors.canvasBg).toBe('#123456');
    expect(wasConfigRecovered()).toBe(true);
  });

  it('rejects unsupported project versions and includes a logo only when explicitly supplied', () => {
    const project = createProjectFile(DEFAULT_CONFIG);
    expect(project).not.toHaveProperty('logo');
    expect(() => parseProjectFile(JSON.stringify({ ...project, version: 99 }), DEFAULT_CONFIG)).toThrow(
      /version|unsupported/iu,
    );
    expect(() =>
      parseProjectFile(
        JSON.stringify({ ...project, document: { version: 999, config: DEFAULT_CONFIG } }),
        DEFAULT_CONFIG,
      ),
    ).toThrow(/version|unsupported/iu);
    expect(() =>
      parseProjectFile(
        JSON.stringify({ ...project, logo: { logo: { svg: '<svg><script/></svg>', name: 'Bad' }, corner: 'br' } }),
        DEFAULT_CONFIG,
      ),
    ).toThrow(/unsupported content/iu);
  });
  it('retains the first creation after saving 25 creations', () => {
    let now = 1;
    vi.spyOn(Date, 'now').mockImplementation(() => now++);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>';
    for (let index = 0; index < 25; index++)
      expect(saveSnapshot(`Creation ${index}`, DEFAULT_CONFIG, svg, DEFAULT_CONFIG)).not.toBeNull();
    const gallery = loadGallery(DEFAULT_CONFIG);
    expect(gallery).toHaveLength(25);
    expect(gallery.some((item) => item.name === 'Creation 0')).toBe(true);
  });
  it('shares the actual custom colors with a browser without that palette', () => {
    const palette = createEmptyPalette();
    palette.colors.canvasBg = '#123456';
    addCustomPalette(palette);
    const link = encodeConfigToUrl({ ...DEFAULT_CONFIG, paletteId: palette.id }, { defaults: DEFAULT_CONFIG });
    expect(link).not.toBeNull();
    resetCustomPalettes();
    window.location.hash = new URL(link!).hash;
    const decoded = decodeConfigFromUrl(DEFAULT_CONFIG)!;
    expect(generateScene(decoded).palette.colors).toEqual(palette.colors);
  });
  it('preserves saved colors when the library palette changes or is deleted', () => {
    const palette = createEmptyPalette();
    palette.colors.canvasBg = '#123456';
    addCustomPalette(palette);
    expect(
      saveSnapshot(
        'Original',
        { ...DEFAULT_CONFIG, paletteId: palette.id },
        '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
        DEFAULT_CONFIG,
      ),
    ).not.toBeNull();
    updateCustomPalette({ ...palette, colors: { ...palette.colors, canvasBg: '#abcdef' } });
    expect(generateScene(loadGallery(DEFAULT_CONFIG)[0]!.config).palette.colors.canvasBg).toBe('#123456');
    resetCustomPalettes();
    expect(generateScene(loadGallery(DEFAULT_CONFIG)[0]!.config).palette.colors.canvasBg).toBe('#123456');
  });
});
