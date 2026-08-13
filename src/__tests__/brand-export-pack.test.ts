import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import {
  brandPackManifestFilename,
  createBrandPackConfigs,
  createBrandPackManifest,
  renderBrandPackSvg,
  BRAND_PACK_RASTER_SCALE,
} from '../brand-kit/export-pack.js';
import { injectBrandLogoMark, parseSvgCanvasSize, prepareNestedLogoSvg } from '../brand-kit/logo-placement.js';
import { sanitizeBrandLogo } from '../brand-kit/logo.js';
import { createBrandKit } from '../brand-kit/persistence.js';
import { BRAND_PACK_MANIFEST_KIND } from '../brand-kit/types.js';
import { COLOR_SETS } from '../palettes/palettes.js';

describe('brand export pack configs', () => {
  it('builds one config per kit format with remapped canvas sizes', () => {
    const palette = COLOR_SETS[0]!;
    const kit = {
      ...createBrandKit(palette),
      formats: ['hero', 'square'] as Array<'hero' | 'square'>,
    };
    const base = structuredClone(DEFAULT_CONFIG);
    base.seed = 'brand-pack-seed';
    base.canvas = { width: 800, height: 600, aspectRatio: 'custom', background: '#fff' };

    const items = createBrandPackConfigs(base, kit);
    expect(items).toHaveLength(2);
    expect(items.map((item) => item.formatId)).toEqual(['hero', 'square']);
    expect(items[0]?.config.canvas).toMatchObject({ width: 1600, height: 900 });
    expect(items[1]?.config.canvas).toMatchObject({ width: 1080, height: 1080 });
    // Identity fields preserved.
    expect(items[0]?.config.seed).toBe('brand-pack-seed');
    expect(items[0]?.config.paletteId).toBe(base.paletteId);
    expect(items[0]?.filename).toContain('hero');
    expect(items[0]?.filename).toContain('.png');
  });

  it('defaults to the four standard formats when kit formats are empty', () => {
    const kit = { ...createBrandKit(COLOR_SETS[0]!), formats: [] };
    const items = createBrandPackConfigs(DEFAULT_CONFIG, kit);
    expect(items.map((item) => item.formatId)).toEqual(['hero', 'social', 'story', 'square']);
  });
});

describe('brand logo placement', () => {
  const sceneSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><rect width="800" height="600" fill="#fff"/></svg>';

  it('parses canvas size from viewBox', () => {
    expect(parseSvgCanvasSize(sceneSvg)).toEqual({ width: 800, height: 600 });
  });

  it('injects a bottom-right corner mark with logo content when present', () => {
    const logo = sanitizeBrandLogo(
      '<svg viewBox="0 0 100 50"><rect width="100" height="50" fill="#111"/></svg>',
      'mark.svg',
    );
    const out = injectBrandLogoMark(sceneSvg, logo);
    expect(out).toContain('data-brand-logo="mark"');
    expect(out).toContain('data-brand-logo-corner="br"');
    expect(out).toContain('fill="#111"');
    expect(out.indexOf('data-brand-logo')).toBeLessThan(out.lastIndexOf('</svg>'));
    // Nested mark should sit near bottom-right (x near 800 - pad - markW).
    expect(out).toMatch(/translate\(\s*[5-7]\d{2}\./u);
  });

  it('honours corner placement', () => {
    const logo = sanitizeBrandLogo(
      '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#000"/></svg>',
      'dot.svg',
    );
    const tl = injectBrandLogoMark(sceneSvg, logo, { corner: 'tl' });
    expect(tl).toContain('data-brand-logo-corner="tl"');
    expect(tl).toMatch(/translate\(\s*24\./u); // ~4% of 600 short side
  });

  it('leaves SVG unchanged without a parseable canvas', () => {
    const logo = sanitizeBrandLogo('<svg viewBox="0 0 1 1"></svg>', 'x.svg');
    const bare = '<g></g>';
    expect(injectBrandLogoMark(bare, logo)).toBe(bare);
  });

  it('prepareNestedLogoSvg forces mark dimensions and drops absolute size attrs', () => {
    const logo = sanitizeBrandLogo(
      '<svg width="200" height="100" viewBox="0 0 20 10"><path d="M0 0h20v10z"/></svg>',
      'sized.svg',
    );
    const nested = prepareNestedLogoSvg(logo, 48, 24);
    expect(nested).toContain('width="48"');
    expect(nested).toContain('height="24"');
    expect(nested).not.toMatch(/width="200"/u);
    expect(nested).toContain('path');
  });

  it('renderBrandPackSvg embeds logo only when the kit has one', () => {
    // Geometric patterns only — avoid Phosphor SVG parse / DOMParser in node tests.
    const base = structuredClone(DEFAULT_CONFIG);
    base.seed = 'logo-pack';
    base.iconMode = 'simple';
    base.enabledPatterns = ['diagonal-split', 'checkerboard'];
    base.grid = { ...base.grid, cols: 4, rows: 3, cellSize: 48 };
    base.canvas = { width: 400, height: 300, aspectRatio: 'custom', background: '#eee' };
    const kit = createBrandKit(COLOR_SETS[0]!);
    const without = renderBrandPackSvg(base, kit);
    expect(without).not.toContain('data-brand-logo');
    expect(without).toContain('viewBox=');

    const withLogo = {
      ...kit,
      logo: sanitizeBrandLogo('<svg viewBox="0 0 8 8"><rect width="8" height="8" fill="#abc"/></svg>', 'brand.svg'),
    };
    const withMark = renderBrandPackSvg(base, withLogo, { corner: 'tr' });
    expect(withMark).toContain('data-brand-logo="brand"');
    expect(withMark).toContain('data-brand-logo-corner="tr"');
    expect(withMark).toContain('fill="#abc"');
  });
});

describe('brand pack enriched manifest', () => {
  it('lists generated files with dimensions, seed, and palette roles without logo SVG', () => {
    const palette = COLOR_SETS[0]!;
    const kit = {
      ...createBrandKit(palette),
      formats: ['hero', 'square'] as Array<'hero' | 'square'>,
      logo: sanitizeBrandLogo('<svg viewBox="0 0 4 4"><rect width="4" height="4" fill="#000"/></svg>', 'mark.svg'),
    };
    const base = structuredClone(DEFAULT_CONFIG);
    base.seed = 'manifest-seed-xyz';
    base.paletteId = palette.id;
    base.canvas = { width: 800, height: 600, aspectRatio: 'custom', background: '#fff' };

    const items = createBrandPackConfigs(base, kit);
    const manifest = createBrandPackManifest(base, kit, items, {
      exportedAt: 1_700_000_000_000,
      logoPlacement: { corner: 'br' },
    });

    expect(manifest.kind).toBe(BRAND_PACK_MANIFEST_KIND);
    expect(manifest.version).toBe(1);
    expect(manifest.exportedAt).toBe(1_700_000_000_000);
    expect(manifest.seed).toBe('manifest-seed-xyz');
    expect(manifest.paletteId).toBe(palette.id);
    expect(manifest.logoMark).toBe(true);
    expect(manifest.logoCorner).toBe('br');
    expect(manifest.colors.primary).toMatch(/^#/u);
    expect(manifest.files).toHaveLength(2);
    expect(manifest.files[0]).toMatchObject({
      formatId: 'hero',
      width: 1600,
      height: 900,
      rasterScale: BRAND_PACK_RASTER_SCALE,
      seed: 'manifest-seed-xyz',
      logoMark: true,
    });
    expect(manifest.files[0]?.filename).toContain('hero');
    expect(manifest.files[0]?.filename).toMatch(/\.png$/u);
    expect(manifest.kit.logoName).toBe('mark');
    expect(JSON.stringify(manifest)).not.toContain('<svg');
    expect(manifest.failed).toEqual([]);
  });

  it('omits failed formats and records them on the manifest', () => {
    const kit = {
      ...createBrandKit(COLOR_SETS[0]!),
      formats: ['hero', 'social', 'square'] as Array<'hero' | 'social' | 'square'>,
    };
    const items = createBrandPackConfigs(DEFAULT_CONFIG, kit);
    const manifest = createBrandPackManifest(DEFAULT_CONFIG, kit, items, {
      failed: ['social'],
      exportedFilenames: new Set([items[0]!.filename, items[2]!.filename]),
    });
    expect(manifest.failed).toEqual(['social']);
    expect(manifest.files.map((f) => f.formatId)).toEqual(['hero', 'square']);
    expect(manifest.logoMark).toBe(false);
    expect(manifest.logoCorner).toBeNull();
  });

  it('builds a stable pack manifest filename from kit name and seed', () => {
    const kit = createBrandKit(COLOR_SETS[0]!);
    expect(brandPackManifestFilename({ ...kit, name: 'Acme Co!' }, 'AbCdef12-rest')).toBe('acme-co-pack-abcdef12.json');
  });
});
