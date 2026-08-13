import { beforeEach, describe, expect, it } from 'vitest';
import { auditBrandContrast, simulateColorVision } from '../brand-kit/accessibility.js';
import { createBrandKitManifest, getCanvasForBrandFormat, getBrandFormats } from '../brand-kit/formats.js';
import { sanitizeBrandLogo } from '../brand-kit/logo.js';
import {
  applyBrandKitToPalette,
  createBrandKit,
  loadBrandKits,
  saveBrandKit,
  setBrandRoleColor,
} from '../brand-kit/persistence.js';
import type { PaletteSpec } from '../generator/types.js';
import { persistFailureMessage, safeStorageSet } from '../utils/safe-storage.js';

const palette: PaletteSpec = {
  id: 'test-palette',
  name: 'Test palette',
  colors: {
    canvasBg: '#ffffff',
    panelBg: '#f4f4f5',
    panelBgAlt: '#e4e4e7',
    foreground: '#18181b',
    mutedText: '#52525b',
    accentA: '#2563eb',
    accentB: '#7c3aed',
    accentC: '#db2777',
    warning: '#b45309',
    line: '#18181b',
    shadow: '#00000033',
    glow: '#2563eb66',
  },
};

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  clear() {
    this.values.clear();
  }
}

const storage = new MemoryStorage();

beforeEach(() => {
  storage.clear();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
});

describe('brand kit persistence', () => {
  it('keeps locked semantic colors separately and applies only locked roles to a palette', () => {
    const kit = setBrandRoleColor(createBrandKit(palette), 'primary', '#ff0000');
    const applied = applyBrandKitToPalette(kit, palette);

    expect(applied.colors.accentA).toBe('#ff0000');
    expect(applied.colors.warning).toBe(palette.colors.warning);
    expect(kit.colors.primary).toBe('#ff0000');
  });

  it('persists a versioned kit and ignores malformed storage entries', () => {
    const kit = createBrandKit(palette);
    saveBrandKit(kit);
    storage.setItem('pattern-creator-brand-kits:v1', JSON.stringify([kit, { id: 3 }, null]));

    const result = loadBrandKits();
    expect(result).toHaveLength(1);
    expect(result[0]?.version).toBe(1);
    expect(result[0]?.roleBindings.primary).toBe('accentA');
    expect(result[0]?.logoCorner).toBe('br');
  });

  it('normalizes missing or invalid logo corners to bottom-right', () => {
    const kit = createBrandKit(palette);
    expect(kit.logoCorner).toBe('br');
    saveBrandKit({ ...kit, logoCorner: 'tl' });
    expect(loadBrandKits()[0]?.logoCorner).toBe('tl');
    storage.setItem('pattern-creator-brand-kits:v1', JSON.stringify([{ ...kit, logoCorner: 'nope' }]));
    expect(loadBrandKits()[0]?.logoCorner).toBe('br');
  });

  it('repairs malformed stored colors and discards an unsafe stored logo', () => {
    const kit = createBrandKit(palette);
    storage.setItem(
      'pattern-creator-brand-kits:v1',
      JSON.stringify([
        {
          ...kit,
          colors: { ...kit.colors, primary: 'not-a-color', text: '#abc' },
          logo: { name: 'unsafe', svg: '<svg onload="alert(1)"></svg>', viewBox: '0 0 1 1' },
        },
      ]),
    );

    const [restored] = loadBrandKits();
    expect(restored?.colors.primary).toBe('#000000');
    expect(restored?.colors.text).toBe('#aabbcc');
    expect(restored?.logo).toBeUndefined();
  });
});

describe('brand accessibility helpers', () => {
  it('reports the normal and large WCAG levels explicitly', () => {
    const kit = createBrandKit(palette);
    const [textOnBackground] = auditBrandContrast(kit.colors);

    expect(textOnBackground?.foreground).toBe('text');
    expect(textOnBackground?.background).toBe('background');
    expect(textOnBackground?.normalAa).toBe(true);
    expect(textOnBackground?.normalAaa).toBe(true);
    expect(textOnBackground?.largeAa).toBe(true);
    expect(textOnBackground?.largeAaa).toBe(true);
  });

  it('returns stable valid hex approximations for each color-vision mode', () => {
    expect(simulateColorVision('#ff0000', 'protanopia')).toMatch(/^#[\da-f]{6}$/iu);
    expect(simulateColorVision('#ff0000', 'deuteranopia')).toMatch(/^#[\da-f]{6}$/iu);
    expect(simulateColorVision('#ff0000', 'tritanopia')).toMatch(/^#[\da-f]{6}$/iu);
    expect(simulateColorVision('#ff0000', 'protanopia')).toBe(simulateColorVision('#ff0000', 'protanopia'));
  });
});

describe('brand kit logo and formats', () => {
  it('accepts a compact safe SVG and rejects executable content', () => {
    const gradientLogo = sanitizeBrandLogo(
      '<svg viewBox="0 0 10 10"><defs><linearGradient id="g"/></defs><path fill="url(#g)" d="M0 0h10v10z"/></svg>',
      'mark.svg',
    );
    expect(gradientLogo.name).toBe('mark');
    expect(gradientLogo.svg).toContain('id="g"');
    expect(() => sanitizeBrandLogo('<svg onload="alert(1)"></svg>', 'unsafe.svg')).toThrow('unsupported');
    expect(() => sanitizeBrandLogo('<svg><path fill="url(https://example.com/a.svg)"/></svg>', 'unsafe.svg')).toThrow(
      'unsupported',
    );
  });

  it('provides hero, social, story, and square configs without embedding the logo source', () => {
    const kit = { ...createBrandKit(palette), logo: sanitizeBrandLogo('<svg></svg>', 'mark.svg') };
    const manifest = createBrandKitManifest(kit);

    expect(getBrandFormats(['hero', 'social', 'story', 'square'])).toHaveLength(4);
    expect(getCanvasForBrandFormat('story', '#ffffff')).toMatchObject({
      width: 1080,
      height: 1920,
      aspectRatio: '9:16',
    });
    expect(manifest.kit.logoName).toBe('mark');
    expect(JSON.stringify(manifest)).not.toContain('<svg');
  });
});

describe('safeStorageSet', () => {
  it('returns ok when setItem succeeds', () => {
    expect(safeStorageSet('pattern-creator-test', '1')).toEqual({ ok: true });
  });

  it('maps QuotaExceededError without throwing', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => null,
        setItem: () => {
          const error = new Error('The quota has been exceeded.');
          error.name = 'QuotaExceededError';
          throw error;
        },
      },
    });
    expect(safeStorageSet('pattern-creator-test', '1')).toEqual({ ok: false, reason: 'quota' });
    expect(persistFailureMessage('quota')).toMatch(/could not/i);
  });

  it('maps SecurityError to blocked', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => null,
        setItem: () => {
          const error = new Error('blocked');
          error.name = 'SecurityError';
          throw error;
        },
      },
    });
    expect(safeStorageSet('pattern-creator-test', '1')).toEqual({ ok: false, reason: 'blocked' });
  });
});

describe('brand kit quota', () => {
  it('does not throw when localStorage is full', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => '[]',
        setItem: () => {
          const error = new Error('The quota has been exceeded.');
          error.name = 'QuotaExceededError';
          throw error;
        },
      },
    });
    const kit = createBrandKit(palette);
    expect(() => saveBrandKit(kit)).not.toThrow();
    expect(saveBrandKit(kit)).toEqual({ ok: false, reason: 'quota' });
  });
});
