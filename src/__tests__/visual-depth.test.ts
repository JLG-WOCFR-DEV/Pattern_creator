import { describe, it, expect } from 'vitest';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { generateScene } from '../generator/generateScene.js';
import type { GeneratorConfig } from '../generator/types.js';

const BASE_CONFIG: GeneratorConfig = {
  seed: 'vd-test',
  pixelMotion: {
    enabled: false,
    groups: [],
    states: [
      {
        id: 'state-1',
        name: 'State 1',
        holdMs: 500,
        transitionMs: 700,
        easing: 'ease-out',
        stagger: 'together',
        poses: [],
      },
    ],
    activeStateId: 'state-1',
    fps: 30,
    loop: true,
  },
  canvas: { width: 640, height: 360, aspectRatio: '16:9', background: '#0a0a0a' },
  grid: { cols: 4, rows: 2, cellSize: 80, showGrid: false, gridColor: '#fff', gridOpacity: 0.1, uniformGrid: true },
  paletteId: 'monochrome',
  artDirectionPresetId: 'graphic-realism-terminal',
  enabledPatterns: ['diagonal-split', 'checkerboard', 'dot-matrix'],
  phosphorWeight: 'regular',
  cellBackground: { enabled: true, colorRole: 'panelBg', opacity: 1.0 },
  cellAnimation: {
    enabled: false,
    mode: 'all',
    randomProbability: 0.5,
    direction: 'left-to-right',
    randomDirections: ['left-to-right'],
    staggerMode: 'linear',
    durationMs: 600,
    staggerMs: 50,
  },
  density: {
    patternDensity: 0.8,
    microDetailDensity: 0.3,
    speedlineDensity: 0.2,
    badgeDensity: 0.1,
    largePanelProbability: 0.3,
    emptySpaceProbability: 0.1,
    overlayDensity: 0,
  },
  text: {
    enabled: true,
    value: 'TEST',
    placement: 'preset',
    preset: 'center',
    uppercase: true,
    maxFontSize: 72,
    minFontSize: 16,
    letterSpacing: 0.1,
    textMode: 'full',
    paddingY: 12,
    fontFamily: 'monospace',
    align: 'center',
    valign: 'middle',
    showBackground: true,
    fontWeight: 700,
    colorRole: 'auto',
    strokeColor: 'none',
    strokeWidth: 0,
    glowEnabled: false,
    glowColor: '#c8ff00',
    glowBlur: 4,
    textCount: 1,
  },
  animation: { mode: 'none', durationMs: 1500, staggerMs: 80, easing: 'easeOutCubic' },
  motion: {
    seed: 'motion-test',
    placement: 'reveal',
    reveal: { recipe: 'cell-fill', fillMode: 'clip', intensity: 0.65 },
    loop: { mode: 'none', intensity: 0.25, durationMs: 6000 },
    transition: { mode: 'grid-reseed' },
  },
  iconMode: 'simple',
  animatedIconTrigger: 'hover',
  animatedIconPause: 2,
  uniqueIcons: false,
  seamless: { enabled: false, preview: true, mode: 'gutter' },
  visualDepth: {
    gradientOverlay: {
      enabled: false,
      spec: {
        type: 'linear',
        angle: 0,
        stops: [
          { color: 'accentA', offset: 0 },
          { color: 'transparent', offset: 1 },
        ],
      },
      opacity: 0.3,
    },
    globalBlendMode: 'normal',
    blockShadow: { enabled: false, dx: 0, dy: 2, blur: 6, color: '#000000' },
    textShadow: { enabled: false, dx: 0, dy: 2, blur: 4, color: '#000000' },
  },
  backgroundMaterial: { kind: 'none', intensity: 0.35, scale: 1, blendMode: 'multiply' },
  maskOverlay: { kind: 'none', intensity: 0.45, feather: 0.55, radiusRatio: 0.06 },
  layers: [
    {
      id: 'bg',
      name: 'Background',
      visible: true,
      zIndex: 0,
      depth: 0,
      parallax: 0,
      opacity: 1,
      blendMode: 'normal',
    },
    {
      id: 'cellBg',
      name: 'Cell Background',
      visible: true,
      zIndex: 1,
      depth: 0.5,
      parallax: 0,
      opacity: 1,
      blendMode: 'normal',
    },
    {
      id: 'main',
      name: 'Main',
      visible: true,
      zIndex: 2,
      depth: 1,
      parallax: 0.5,
      opacity: 1,
      blendMode: 'normal',
    },
    {
      id: 'detail',
      name: 'Detail',
      visible: true,
      zIndex: 3,
      depth: 2,
      parallax: 1,
      opacity: 1,
      blendMode: 'normal',
    },
  ],
};

describe('visual depth - no effects (baseline)', () => {
  const scene = generateScene(BASE_CONFIG);

  it('produces valid SVG output', () => {
    const svg = renderSceneToSvg(scene);
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });

  it('includes background rect', () => {
    const svg = renderSceneToSvg(scene);
    expect(svg).toContain('fill="#0a0a0a"');
  });

  it('does not include gradient defs when disabled', () => {
    const svg = renderSceneToSvg(scene);
    expect(svg).not.toContain('linearGradient');
    expect(svg).not.toContain('radialGradient');
  });

  it('does not include block shadow filter when disabled', () => {
    const svg = renderSceneToSvg(scene);
    expect(svg).not.toContain('block-shadow');
  });

  it('does not include text shadow filter when disabled', () => {
    const svg = renderSceneToSvg(scene);
    expect(svg).not.toContain('text-shadow');
  });
});

describe('visual depth - gradient overlay', () => {
  const gradConfig: GeneratorConfig = {
    ...BASE_CONFIG,
    visualDepth: {
      ...BASE_CONFIG.visualDepth,
      gradientOverlay: {
        enabled: true,
        spec: {
          type: 'linear',
          angle: 90,
          stops: [
            { color: 'accentA', offset: 0 },
            { color: 'transparent', offset: 1 },
          ],
        },
        opacity: 0.5,
      },
    },
  };
  const scene = generateScene(gradConfig);

  it('emits linearGradient def when enabled', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: gradConfig.visualDepth,
    });
    expect(svg).toContain('<linearGradient');
    expect(svg).toContain('gradient-overlay');
  });

  it('renders gradient overlay rect with correct opacity', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: gradConfig.visualDepth,
    });
    expect(svg).toContain('fill="url(#gradient-overlay)"');
    expect(svg).toContain('opacity="0.5"');
  });

  it('includes stop elements', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: gradConfig.visualDepth,
    });
    expect(svg).toContain('<stop');
    expect(svg).toContain('offset="0%"');
    expect(svg).toContain('offset="100%"');
  });
});

describe('visual depth - radial gradient', () => {
  const radConfig: GeneratorConfig = {
    ...BASE_CONFIG,
    visualDepth: {
      ...BASE_CONFIG.visualDepth,
      gradientOverlay: {
        enabled: true,
        spec: {
          type: 'radial',
          angle: 0,
          stops: [
            { color: 'accentB', offset: 0 },
            { color: 'transparent', offset: 1 },
          ],
        },
        opacity: 0.4,
      },
    },
  };
  const scene = generateScene(radConfig);

  it('emits radialGradient def when type is radial', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: radConfig.visualDepth,
    });
    expect(svg).toContain('<radialGradient');
    expect(svg).not.toContain('<linearGradient');
  });
});

describe('visual depth - blend mode', () => {
  const blendConfig: GeneratorConfig = {
    ...BASE_CONFIG,
    visualDepth: {
      ...BASE_CONFIG.visualDepth,
      globalBlendMode: 'screen',
      gradientOverlay: {
        enabled: true,
        opacity: 0.3,
        spec: {
          type: 'linear',
          angle: 180,
          stops: [
            { color: 'accentA', offset: 0 },
            { color: 'transparent', offset: 1 },
          ],
        },
      },
    },
  };
  const scene = generateScene(blendConfig);

  it('applies globalBlendMode only on the gradient overlay rect', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: blendConfig.visualDepth,
    });
    expect(svg).toContain('mix-blend-mode:screen');
    expect(svg).toContain('gradient-overlay');
    // Pattern layers must not inherit atmosphere blend (that blacked out soft-wash / vignette).
    expect(svg).not.toMatch(/data-layer="main"[^>]*mix-blend-mode:/);
    expect(svg).not.toMatch(/data-layer="cellBg"[^>]*mix-blend-mode:/);
  });

  it('still honours per-layer blendMode on pattern groups', () => {
    const layered = structuredClone(blendConfig);
    layered.layers = layered.layers.map((layer) =>
      layer.id === 'main' ? { ...layer, blendMode: 'multiply' as const } : layer,
    );
    const layeredScene = generateScene(layered);
    const svg = renderSceneToSvg(layeredScene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: layered.visualDepth,
    });
    expect(svg).toMatch(/data-layer="main"[^>]*mix-blend-mode:multiply/);
  });
});

describe('visual depth - block shadow', () => {
  const shadowConfig: GeneratorConfig = {
    ...BASE_CONFIG,
    visualDepth: {
      ...BASE_CONFIG.visualDepth,
      blockShadow: { enabled: true, dx: 3, dy: 4, blur: 8, color: '#ff0000' },
    },
  };
  const scene = generateScene(shadowConfig);

  it('emits feDropShadow filter def', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: shadowConfig.visualDepth,
    });
    expect(svg).toContain('feDropShadow');
    expect(svg).toContain('dx="3"');
    expect(svg).toContain('dy="4"');
    expect(svg).toContain('stdDeviation="8"');
    expect(svg).toContain('flood-color="#ff0000"');
  });

  it('applies shadow filter to block groups', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: shadowConfig.visualDepth,
    });
    expect(svg).toContain('filter="url(#block-shadow)"');
  });
});

describe('visual depth - text shadow', () => {
  const tsConfig: GeneratorConfig = {
    ...BASE_CONFIG,
    visualDepth: {
      ...BASE_CONFIG.visualDepth,
      textShadow: { enabled: true, dx: 1, dy: 2, blur: 3, color: '#000000' },
    },
  };
  const scene = generateScene(tsConfig);

  it('applies text shadow filter to text group', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: tsConfig.visualDepth,
    });
    expect(svg).toContain('filter="url(#text-shadow)"');
  });
});

describe('visual depth - combined effects', () => {
  const fullConfig: GeneratorConfig = {
    ...BASE_CONFIG,
    visualDepth: {
      gradientOverlay: {
        enabled: true,
        spec: {
          type: 'linear',
          angle: 45,
          stops: [
            { color: 'foreground', offset: 0 },
            { color: 'transparent', offset: 1 },
          ],
        },
        opacity: 0.2,
      },
      globalBlendMode: 'overlay',
      blockShadow: { enabled: true, dx: 0, dy: 2, blur: 4, color: '#000000' },
      textShadow: { enabled: true, dx: 0, dy: 1, blur: 2, color: '#000000' },
    },
  };
  const scene = generateScene(fullConfig);

  it('renders all effects simultaneously', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: fullConfig.visualDepth,
    });
    expect(svg).toContain('<linearGradient');
    expect(svg).toContain('mix-blend-mode:overlay');
    expect(svg).toContain('filter="url(#block-shadow)"');
    expect(svg).toContain('filter="url(#text-shadow)"');
    expect(svg).toContain('opacity="0.2"');
  });

  it('generates valid SVG with all effects', () => {
    const svg = renderSceneToSvg(scene, {
      progress: 1,
      cellAnimation: BASE_CONFIG.cellAnimation,
      visualDepth: fullConfig.visualDepth,
    });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>') || svg.endsWith('</svg>\n')).toBe(true);
  });
});
