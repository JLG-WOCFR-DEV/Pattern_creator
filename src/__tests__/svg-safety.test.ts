import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { getCanvasSize } from '../generator/grid.js';
import { primitiveToSvg, renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { normalizeConfig } from '../templates/config-schema.js';
import { isSafeSvgMarkup, sanitizeSvgPaint, sanitizeSvgTransform } from '../utils/svg-safety.js';

describe('SVG safety boundary', () => {
  it('escapes every string attribute emitted by vector primitives', () => {
    const svg = primitiveToSvg({
      type: 'path',
      d: 'M0 0 L10 10" onload="alert(1)',
      fill: '#fff" onload="alert(1)',
      stroke: 'none',
      transform: 'translate(0)" onload="alert(1)',
      className: 'icon" onload="alert(1)',
    });
    expect(svg).not.toContain('" onload="');
    expect(svg).toContain('&quot; onload=&quot;');
  });

  it('rejects executable paint and transform syntax', () => {
    expect(sanitizeSvgPaint('url(javascript:alert(1))', '#000')).toBe('#000');
    expect(sanitizeSvgTransform('translate(1)" onload="alert(1)')).toBeUndefined();
  });

  it('rejects executable SVG markup restored from legacy browser storage', () => {
    expect(isSafeSvgMarkup('<svg><script>alert(1)</script></svg>')).toBe(false);
    expect(isSafeSvgMarkup('<svg><rect onload="alert(1)"/></svg>')).toBe(false);
    expect(isSafeSvgMarkup('<svg><use href="https://example.com/payload.svg#x"/></svg>')).toBe(false);
    expect(isSafeSvgMarkup('<svg><use href="#local-symbol"/></svg>')).toBe(true);
  });

  it('normalizes hostile shared configuration before rendering', () => {
    const normalized = normalizeConfig(
      {
        ...DEFAULT_CONFIG,
        canvas: { ...DEFAULT_CONFIG.canvas, background: 'url(javascript:alert(1))' },
        text: {
          ...DEFAULT_CONFIG.text,
          enabled: true,
          fontFamily: 'mono" onload="alert(1)',
          strokeColor: 'url(javascript:alert(1))',
        },
      },
      DEFAULT_CONFIG,
    );
    expect(normalized).not.toBeNull();
    expect(normalized?.canvas.background).toBe(DEFAULT_CONFIG.canvas.background);
    expect(normalized?.text.fontFamily).toBe(DEFAULT_CONFIG.text.fontFamily);
    expect(normalized?.text.strokeColor).toBe(DEFAULT_CONFIG.text.strokeColor);
    const svg = renderSceneToSvg(generateScene(normalized ?? DEFAULT_CONFIG));
    expect(svg).not.toContain('javascript:');
    expect(svg).not.toContain(' onload=');
  });
});

describe('canvas geometry integrity', () => {
  it('fits the generated grid exactly to configured canvas dimensions', () => {
    const config = {
      ...DEFAULT_CONFIG,
      canvas: { ...DEFAULT_CONFIG.canvas, width: 3840, height: 2160 },
      grid: { ...DEFAULT_CONFIG.grid, cols: 32, rows: 18, cellSize: 80 },
    };
    const scene = generateScene(config);
    expect(getCanvasSize(scene.grid)).toEqual({ width: 3840, height: 2160 });
    expect(renderSceneToSvg(scene)).toContain('viewBox="0 0 3840 2160" width="3840" height="2160"');
  });
});
