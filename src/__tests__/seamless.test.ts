import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { getCanvasSize } from '../generator/grid.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { createSeamlessCssSnippet, overlaySeamGrid, renderSeamlessPreviewSvg } from '../renderers/svg/seamless.js';

describe('seamless rendering', () => {
  it('builds a tile with a protected, uniform border on all four edges (gutter)', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.seed = 'seamless-structure';
    config.grid.showGrid = true;
    config.enabledPatterns = ['diagonal-split', 'checkerboard', 'dot-matrix'];
    config.seamless = { enabled: true, preview: true, mode: 'gutter' };
    const scene = generateScene(config);

    const svg = renderSceneToSvg(scene, undefined, { seamless: true, seamlessMode: 'gutter' });

    expect(svg).toContain('id="seamless-safe-clip"');
    expect(svg).toContain('id="cell-backgrounds" clip-path="url(#seamless-safe-clip)"');
    // Pattern content is grouped per layer and clipped to the seamless gutter.
    expect(svg).toMatch(/id="layer-[^"]+"\s+clip-path="url\(#seamless-safe-clip\)"/);
    expect(svg).toContain('data-layer=');
    expect(svg).not.toContain('<line x1=');
    expect(svg).not.toContain('data-seamless-wrap');
  });

  it('wrap mode dual-stamps edge primitives without a quiet gutter clip', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.seed = 'seamless-wrap';
    config.enabledPatterns = ['diagonal-split', 'checkerboard', 'dot-matrix'];
    config.seamless = { enabled: true, preview: true, mode: 'wrap' };
    config.grid.cols = 6;
    config.grid.rows = 4;
    const scene = generateScene(config);
    const svg = renderSceneToSvg(scene, undefined, { seamless: true, seamlessMode: 'wrap' });

    expect(svg).not.toContain('id="seamless-safe-clip"');
    // At least one dual-stamped clone when blocks sit near edges on a dense tile.
    expect(svg).toContain('data-seamless-wrap="1"');
  });

  it('reuses the exact tile nine times in the deterministic 3 by 3 preview', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.seed = 'seamless-preview';
    config.enabledPatterns = ['diagonal-split', 'checkerboard', 'dot-matrix'];
    const scene = generateScene(config);
    const tile = renderSceneToSvg(scene, undefined, { seamless: true, seamlessMode: 'gutter' });
    const size = getCanvasSize(scene.grid);

    const preview = renderSeamlessPreviewSvg(tile, size.width, size.height);

    expect(preview).toContain('<symbol id="seamless-tile"');
    expect(preview.match(/<use href="#seamless-tile"/gu)).toHaveLength(9);
    expect(preview).toContain(`viewBox="0 0 ${size.width * 3} ${size.height * 3}"`);
    expect(preview).toContain(`x="${size.width * 2}" y="${size.height * 2}"`);
  });

  it('adds a preview-only seam grid without rewriting the source tile', () => {
    const tile = '<svg viewBox="0 0 100 80" width="100" height="80"><rect width="100" height="80" fill="#fff"/></svg>';
    const sheet = overlaySeamGrid(tile, 100, 80, 3);
    expect(sheet).toContain('data-seam-grid="1"');
    expect(sheet.match(/<line /gu)).toHaveLength(4);
    expect(overlaySeamGrid(tile, 100, 80, 1)).toContain('data-seam-grid="1"');
    expect(overlaySeamGrid(tile, 100, 80, 1)).not.toContain('<line ');
    expect(renderSeamlessPreviewSvg(tile, 100, 80)).not.toContain('data-seam-grid');
  });

  it('creates a CSS background rule that references the matching SVG tile dimensions', () => {
    expect(
      createSeamlessCssSnippet({
        backgroundColor: '#111111',
        imageUrl: './pattern-demo.svg',
        width: 320,
        height: 180,
      }),
    ).toBe(`.pattern-background {
  background-color: #111111;
  background-image: url("./pattern-demo.svg");
  background-repeat: repeat;
  background-size: 320px 180px;
}`);
  });
});
