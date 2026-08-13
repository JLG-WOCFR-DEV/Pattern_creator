import type { GeneratorConfig } from '../generator/types.js';
import { loadPhosphorIcons } from '../assets/phosphor-icons.js';
import { ITSHOVER_ICONS } from '../assets/itshover-icons.js';
import { createAnimatedPattern, createPhosphorPattern } from '../patterns/custom-patterns.js';
import { registerCustomPatterns } from '../patterns/index.js';

const defaultCategoryIcons = loadPhosphorIcons().filter((icon) => icon.categories?.includes('system') ?? false);

export const DEFAULT_ENABLED_PATTERNS = defaultCategoryIcons.map((icon) => icon.id);

registerCustomPatterns([
  ...defaultCategoryIcons.map((icon) => createPhosphorPattern(icon)),
  ...ITSHOVER_ICONS.map((icon) => createAnimatedPattern(icon)),
]);

export const DEFAULT_CONFIG: GeneratorConfig = {
  seed: 'pattern-001',
  canvas: { width: 1280, height: 720, aspectRatio: '16:9', background: '#0a0a0a' },
  grid: {
    cols: 16,
    rows: 9,
    cellSize: 80,
    showGrid: true,
    gridColor: '#ffffff',
    gridOpacity: 0.15,
    uniformGrid: true,
  },
  paletteId: 'monochrome',
  artDirectionPresetId: 'graphic-realism-terminal',
  enabledPatterns: DEFAULT_ENABLED_PATTERNS,
  phosphorWeight: 'regular',
  cellBackground: { enabled: true, colorRole: 'panelBg', opacity: 1 },
  cellAnimation: {
    enabled: true,
    mode: 'all',
    randomProbability: 0.5,
    direction: 'left-to-right',
    randomDirections: [
      'left-to-right',
      'right-to-left',
      'top-to-bottom',
      'bottom-to-top',
      'center-horizontal',
      'center-vertical',
    ],
    // Keep reveals snappy: ~1.2s on the default 16×9 grid (duration + cells × stagger).
    durationMs: 320,
    staggerMode: 'linear',
    staggerMs: 6,
  },
  density: {
    patternDensity: 0.7,
    microDetailDensity: 0.5,
    speedlineDensity: 0.3,
    badgeDensity: 0.2,
    largePanelProbability: 0.4,
    emptySpaceProbability: 0.1,
    overlayDensity: 0,
  },
  text: {
    enabled: false,
    value: 'PATTERN GEN',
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
  animation: { mode: 'launch', durationMs: 900, staggerMs: 28, easing: 'easeOutCubic' },
  motion: {
    seed: 'motion-001',
    reveal: { recipe: 'cell-fill', fillMode: 'clip', intensity: 0.65 },
    loop: { mode: 'none', intensity: 0.25, durationMs: 4000 },
    transition: { mode: 'grid-reseed' },
  },
  iconMode: 'simple',
  // Play once after placement; Advanced can switch to hover/auto loop.
  animatedIconTrigger: 'once',
  animatedIconPause: 1.2,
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
  backgroundMaterial: {
    kind: 'none',
    intensity: 0.35,
    scale: 1,
    blendMode: 'multiply',
  },
  maskOverlay: {
    kind: 'none',
    intensity: 0.45,
    feather: 0.55,
    radiusRatio: 0.06,
  },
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
