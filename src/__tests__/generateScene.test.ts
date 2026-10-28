import { describe, it, expect } from 'vitest';
import { generateScene } from '../generator/generateScene.js';
import type { GeneratorConfig } from '../generator/types.js';

const BASE_CONFIG: GeneratorConfig = {
  seed: 'test-seed',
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
  canvas: { width: 1280, height: 720, aspectRatio: '16:9', background: '#0a0a0a' },
  grid: { cols: 8, rows: 4, cellSize: 80, showGrid: false, gridColor: '#fff', gridOpacity: 0.1, uniformGrid: true },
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
    enabled: false,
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

describe('generateScene', () => {
  it('produces a valid scene with canvas and grid', () => {
    const scene = generateScene(BASE_CONFIG);
    expect(scene.canvas).toBeDefined();
    expect(scene.grid).toBeDefined();
    expect(scene.blocks.length).toBeGreaterThan(0);
  });

  it('is deterministic for same seed', () => {
    const a = generateScene(BASE_CONFIG);
    const b = generateScene(BASE_CONFIG);
    expect(a.blocks.length).toBe(b.blocks.length);
    expect(a.blocks.map((block) => block.id)).toEqual(b.blocks.map((block) => block.id));
  });

  it('produces different output for different seeds', () => {
    const config2 = { ...BASE_CONFIG, seed: 'different-seed' };
    const a = generateScene(BASE_CONFIG);
    const b = generateScene(config2);
    const idsA = a.blocks.map((block) => block.id);
    const idsB = b.blocks.map((block) => block.id);
    expect(idsA).not.toEqual(idsB);
  });

  it('includes cell-background blocks when enabled', () => {
    const scene = generateScene(BASE_CONFIG);
    const cellBgBlocks = scene.blocks.filter((b) => b.patternId === 'cell-background');
    expect(cellBgBlocks.length).toBeGreaterThan(0);
  });

  it('respects enabled patterns only', () => {
    const scene = generateScene(BASE_CONFIG);
    const patternIds = new Set(scene.blocks.map((b) => b.patternId));
    for (const id of patternIds) {
      if (id === 'cell-background') continue;
      expect(BASE_CONFIG.enabledPatterns).toContain(id);
    }
  });

  it('generates layers', () => {
    const scene = generateScene(BASE_CONFIG);
    expect(scene.layers.length).toBe(4);
    expect(scene.layers.map((l) => l.id)).toEqual(['bg', 'cellBg', 'main', 'detail']);
  });

  it('includes text blocks when text is enabled', () => {
    const config = { ...BASE_CONFIG, text: { ...BASE_CONFIG.text, enabled: true, value: 'HELLO' } };
    const scene = generateScene(config);
    expect(scene.textBlocks.length).toBeGreaterThan(0);
  });
});
