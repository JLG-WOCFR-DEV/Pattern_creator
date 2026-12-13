import type {
  AnimationConfig,
  BackgroundMaterialConfig,
  CanvasSpec,
  GeneratorConfig,
  GridSpec,
  MaskOverlayConfig,
  MotionConfig,
  SeamlessConfig,
  VisualDepthConfig,
} from '../generator/types.js';
import { getPalette } from '../palettes/palette-manager.js';
import { maskConfig } from './masks.js';
import { materialConfig } from './materials.js';

/** Export targets understood by the current export surface. */
export type UsagePresetExportFormat = 'svg' | 'png' | 'webp' | 'animated-svg' | 'webm' | 'css' | 'pdf' | 'json';

export type UsagePresetId =
  | 'web-hero-loop'
  | 'social-square'
  | 'story'
  | 'seamless-texture'
  | 'motion-poster'
  | 'soft-dawn'
  | 'neon-night'
  | 'sunset-story'
  | 'paper-grid'
  | 'glass-hud'
  | 'mono-studio'
  | 'mint-seamless';

export type UsagePresetExportConstraints = {
  allowedFormats: readonly UsagePresetExportFormat[];
  recommendedFormat: UsagePresetExportFormat;
  maxWidth: number;
  maxHeight: number;
  maxDurationMs?: number;
  animationFps?: number;
  requiresSeamless?: boolean;
};

/**
 * Locks are paths into the patch below. A parent path (for example `motion`)
 * also locks all of its children. The presets intentionally do not include
 * `seed` or `enabledPatterns`, so applying one never replaces a user's
 * authored identity or pattern library by accident. The suggested palette is
 * applied unless `paletteId` is locked.
 */
export type UsagePresetLock =
  | 'paletteId'
  | 'canvas'
  | 'canvas.width'
  | 'canvas.height'
  | 'canvas.aspectRatio'
  | 'grid'
  | 'grid.cols'
  | 'grid.rows'
  | 'grid.cellSize'
  | 'grid.uniformGrid'
  | 'grid.columnWidths'
  | 'grid.rowHeights'
  | 'density'
  | `density.${keyof GeneratorConfig['density'] & string}`
  | 'animation'
  | 'animation.mode'
  | 'animation.durationMs'
  | 'animation.staggerMs'
  | 'animation.easing'
  | 'motion'
  | 'motion.seed'
  | 'motion.reveal'
  | 'motion.reveal.recipe'
  | 'motion.reveal.fillMode'
  | 'motion.reveal.intensity'
  | 'motion.loop'
  | 'motion.loop.mode'
  | 'motion.loop.intensity'
  | 'motion.loop.durationMs'
  | 'motion.loop.tileTransition'
  | 'motion.loop.morphSpring'
  | 'motion.transition'
  | 'motion.transition.mode'
  | 'seamless'
  | 'seamless.enabled'
  | 'seamless.preview'
  | 'seamless.mode'
  | 'visualDepth'
  | 'visualDepth.gradientOverlay'
  | 'visualDepth.globalBlendMode'
  | 'visualDepth.blockShadow'
  | 'visualDepth.textShadow'
  | 'backgroundMaterial'
  | 'backgroundMaterial.kind'
  | 'backgroundMaterial.intensity'
  | 'backgroundMaterial.scale'
  | 'backgroundMaterial.blendMode'
  | 'maskOverlay'
  | 'maskOverlay.kind'
  | 'maskOverlay.intensity'
  | 'maskOverlay.feather'
  | 'maskOverlay.radiusRatio';

export type UsagePresetPatch = {
  canvas: Pick<CanvasSpec, 'width' | 'height' | 'aspectRatio'>;
  grid: Pick<GridSpec, 'cols' | 'rows' | 'cellSize' | 'uniformGrid' | 'columnWidths' | 'rowHeights'>;
  density: Partial<GeneratorConfig['density']>;
  animation: Pick<AnimationConfig, 'mode' | 'durationMs' | 'staggerMs' | 'easing'>;
  motion: {
    reveal: Pick<MotionConfig['reveal'], 'recipe' | 'fillMode' | 'intensity'>;
    loop: Pick<MotionConfig['loop'], 'mode' | 'intensity' | 'durationMs'>;
    transition: Pick<MotionConfig['transition'], 'mode'>;
  };
  seamless: Pick<SeamlessConfig, 'enabled' | 'preview' | 'mode'>;
  /** Optional atmosphere — omitted keeps the user's current visualDepth. */
  visualDepth?: VisualDepthConfig;
  /** Optional underlay material — omitted keeps the user's current material. */
  backgroundMaterial?: BackgroundMaterialConfig;
  /** Optional attention mask — omitted keeps the user's current mask. */
  maskOverlay?: MaskOverlayConfig;
};

export type UsagePreset = {
  id: UsagePresetId;
  name: string;
  description: string;
  /** Short label for look cards in Create. */
  lookLabel: string;
  /** Accent swatch for the look card (CSS color). */
  lookSwatch: string;
  /** Suggested built-in palette, applied with the look unless the palette is locked. */
  paletteId?: string;
  patch: UsagePresetPatch;
  export: UsagePresetExportConstraints;
};

function visualDepth(
  enabled: boolean,
  spec: VisualDepthConfig['gradientOverlay']['spec'],
  opacity: number,
  extra: Partial<Pick<VisualDepthConfig, 'globalBlendMode' | 'blockShadow' | 'textShadow'>> = {},
): VisualDepthConfig {
  return {
    gradientOverlay: { enabled, spec, opacity },
    globalBlendMode: extra.globalBlendMode ?? 'normal',
    blockShadow: extra.blockShadow ?? { enabled: false, dx: 0, dy: 2, blur: 6, color: '#00000066' },
    textShadow: extra.textShadow ?? { enabled: false, dx: 0, dy: 1, blur: 3, color: '#00000044' },
  };
}

export type ApplyUsagePresetOptions = {
  lockedFields?: readonly UsagePresetLock[];
};

export type UsagePresetApplication = {
  config: GeneratorConfig;
  appliedFields: readonly string[];
  skippedFields: readonly string[];
};

const PRESETS: Record<UsagePresetId, UsagePreset> = {
  'web-hero-loop': {
    id: 'web-hero-loop',
    name: 'Web Hero Loop',
    lookLabel: 'Hero',
    lookSwatch: 'linear-gradient(180deg, #93c5fd 0%, transparent 70%)',
    paletteId: 'arctic-ops',
    description: 'Wide, legible motion for a landing-page hero or product header.',
    patch: {
      canvas: { width: 1920, height: 1080, aspectRatio: '16:9' },
      grid: { cols: 16, rows: 9, cellSize: 120, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.72,
        microDetailDensity: 0.45,
        speedlineDensity: 0.55,
        badgeDensity: 0.22,
        largePanelProbability: 0.36,
        emptySpaceProbability: 0.08,
        overlayDensity: 0.12,
      },
      animation: { mode: 'loop', durationMs: 1100, staggerMs: 28, easing: 'easeOutCubic' },
      motion: {
        reveal: { recipe: 'racing-wipe', fillMode: 'clip', intensity: 0.72 },
        loop: { mode: 'drift', intensity: 0.28, durationMs: 4200 },
        transition: { mode: 'grid-reseed' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'linear',
          angle: 180,
          stops: [
            { color: '#93c5fd', offset: 0 },
            { color: 'transparent', offset: 0.78 },
          ],
        },
        0.36,
        {
          globalBlendMode: 'soft-light',
          blockShadow: { enabled: true, dx: 0, dy: 4, blur: 12, color: '#00000028' },
        },
      ),
      backgroundMaterial: materialConfig('paper', 0.38, 1.1, 'multiply'),
      maskOverlay: maskConfig('vignette', 0.44, 0.58),
    },
    export: {
      allowedFormats: ['svg', 'png', 'webp', 'animated-svg', 'webm', 'json'],
      recommendedFormat: 'animated-svg',
      maxWidth: 3840,
      maxHeight: 2160,
      maxDurationMs: 15_000,
      animationFps: 24,
    },
  },
  'social-square': {
    id: 'social-square',
    name: 'Social Square',
    lookLabel: 'Social',
    lookSwatch: 'radial-gradient(circle, #c4b5fd 0%, transparent 70%)',
    paletteId: 'cyber-sunset',
    description: 'A compact square composition tuned for feeds and share cards.',
    patch: {
      canvas: { width: 1080, height: 1080, aspectRatio: '1:1' },
      grid: { cols: 18, rows: 18, cellSize: 60, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.62,
        microDetailDensity: 0.42,
        speedlineDensity: 0.25,
        badgeDensity: 0.25,
        largePanelProbability: 0.3,
        emptySpaceProbability: 0.12,
        overlayDensity: 0.08,
      },
      animation: { mode: 'loop', durationMs: 900, staggerMs: 18, easing: 'easeOutBack' },
      motion: {
        reveal: { recipe: 'radial-burst', fillMode: 'scale', intensity: 0.62 },
        loop: { mode: 'breathe', intensity: 0.22, durationMs: 3600 },
        transition: { mode: 'colorway-swap' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'radial',
          angle: 0,
          stops: [
            { color: '#c4b5fd', offset: 0 },
            { color: 'transparent', offset: 0.88 },
          ],
        },
        0.4,
        { globalBlendMode: 'screen' },
      ),
      backgroundMaterial: materialConfig('fine-noise', 0.32, 0.95, 'multiply'),
      maskOverlay: maskConfig('radial-soft', 0.48, 0.42),
    },
    export: {
      allowedFormats: ['svg', 'png', 'webp', 'animated-svg', 'webm', 'json'],
      recommendedFormat: 'webp',
      maxWidth: 2160,
      maxHeight: 2160,
      maxDurationMs: 10_000,
      animationFps: 24,
    },
  },
  story: {
    id: 'story',
    name: 'Story',
    lookLabel: 'Story',
    lookSwatch: 'linear-gradient(160deg, #fda4af 0%, transparent 65%)',
    paletteId: 'anti-gravity-archive',
    description: 'Portrait-first framing with a deliberate vertical rhythm for stories.',
    patch: {
      canvas: { width: 1080, height: 1920, aspectRatio: '9:16' },
      grid: { cols: 9, rows: 16, cellSize: 120, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.68,
        microDetailDensity: 0.5,
        speedlineDensity: 0.35,
        badgeDensity: 0.3,
        largePanelProbability: 0.45,
        emptySpaceProbability: 0.15,
        overlayDensity: 0.1,
      },
      animation: { mode: 'launch', durationMs: 1200, staggerMs: 32, easing: 'easeOutCubic' },
      motion: {
        reveal: { recipe: 'panel-slide', fillMode: 'mixed', intensity: 0.76 },
        loop: { mode: 'parallax', intensity: 0.24, durationMs: 4200 },
        transition: { mode: 'wipeout-racing-cut' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'linear',
          angle: 200,
          stops: [
            { color: '#fda4af', offset: 0 },
            { color: 'transparent', offset: 0.7 },
          ],
        },
        0.4,
        { globalBlendMode: 'soft-light' },
      ),
      backgroundMaterial: materialConfig('paper', 0.4, 1, 'multiply'),
      maskOverlay: maskConfig('vignette', 0.54, 0.48),
    },
    export: {
      allowedFormats: ['png', 'webp', 'animated-svg', 'webm', 'json'],
      recommendedFormat: 'webp',
      maxWidth: 2160,
      maxHeight: 3840,
      maxDurationMs: 15_000,
      animationFps: 24,
    },
  },
  'seamless-texture': {
    id: 'seamless-texture',
    name: 'Seamless Texture',
    lookLabel: 'Tile',
    lookSwatch: 'linear-gradient(90deg, #a7f3d0 0%, transparent 100%)',
    paletteId: 'tau-ceti-fog',
    description: 'A repeat-safe tile with restrained motion and CSS background output.',
    patch: {
      canvas: { width: 1024, height: 1024, aspectRatio: '1:1' },
      grid: { cols: 16, rows: 16, cellSize: 64, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.78,
        microDetailDensity: 0.62,
        speedlineDensity: 0.18,
        badgeDensity: 0.1,
        largePanelProbability: 0.22,
        emptySpaceProbability: 0.04,
        overlayDensity: 0.2,
      },
      animation: { mode: 'loop', durationMs: 800, staggerMs: 12, easing: 'easeOutCubic' },
      motion: {
        reveal: { recipe: 'cell-fill', fillMode: 'clip', intensity: 0.35 },
        loop: { mode: 'drift', intensity: 0.18, durationMs: 4800 },
        transition: { mode: 'grid-reseed' },
      },
      seamless: { enabled: true, preview: true, mode: 'wrap' },
      visualDepth: visualDepth(
        false,
        {
          type: 'linear',
          angle: 0,
          stops: [
            { color: 'transparent', offset: 0 },
            { color: 'transparent', offset: 1 },
          ],
        },
        0.15,
      ),
      // Subtle grain only — no mask (edge darkening fights seamless tiles).
      backgroundMaterial: materialConfig('dot-screen', 0.18, 1.2, 'multiply'),
      maskOverlay: maskConfig('none'),
    },
    export: {
      allowedFormats: ['svg', 'png', 'webp', 'css', 'json'],
      recommendedFormat: 'svg',
      maxWidth: 4096,
      maxHeight: 4096,
      requiresSeamless: true,
    },
  },
  'motion-poster': {
    id: 'motion-poster',
    name: 'Motion Poster',
    lookLabel: 'Poster',
    lookSwatch: 'radial-gradient(circle at 30% 20%, #fde68a 0%, transparent 55%)',
    paletteId: 'ag-league-poster',
    description: 'A tall editorial canvas with stronger reveal and transition choreography.',
    patch: {
      canvas: { width: 1440, height: 1800, aspectRatio: 'custom' },
      grid: { cols: 12, rows: 15, cellSize: 120, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.58,
        microDetailDensity: 0.38,
        speedlineDensity: 0.5,
        badgeDensity: 0.34,
        largePanelProbability: 0.42,
        emptySpaceProbability: 0.18,
        overlayDensity: 0.18,
      },
      animation: { mode: 'loop', durationMs: 1400, staggerMs: 36, easing: 'easeInOutCubic' },
      motion: {
        reveal: { recipe: 'terminal-boot', fillMode: 'mixed', intensity: 0.82 },
        loop: { mode: 'rotate', intensity: 0.3, durationMs: 5000 },
        transition: { mode: 'depth-parallax-shift' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'radial',
          angle: 0,
          stops: [
            { color: '#fde68a', offset: 0 },
            { color: 'transparent', offset: 0.75 },
          ],
        },
        0.42,
        {
          globalBlendMode: 'overlay',
          blockShadow: { enabled: true, dx: 0, dy: 6, blur: 16, color: '#00000040' },
        },
      ),
      backgroundMaterial: materialConfig('fine-noise', 0.34, 1, 'multiply'),
      maskOverlay: maskConfig('radial-soft', 0.56, 0.4),
    },
    export: {
      allowedFormats: ['png', 'webp', 'animated-svg', 'webm', 'pdf', 'json'],
      recommendedFormat: 'animated-svg',
      maxWidth: 2880,
      maxHeight: 3600,
      maxDurationMs: 20_000,
      animationFps: 24,
    },
  },
  'soft-dawn': {
    id: 'soft-dawn',
    name: 'Soft Dawn',
    lookLabel: 'Dawn',
    lookSwatch: 'linear-gradient(180deg, #bfdbfe 0%, #fef3c7 100%)',
    paletteId: 'pastel-morning',
    description: 'Calm pastel hero atmosphere with a soft vertical wash.',
    patch: {
      canvas: { width: 1600, height: 900, aspectRatio: '16:9' },
      grid: { cols: 16, rows: 9, cellSize: 100, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.58,
        microDetailDensity: 0.35,
        speedlineDensity: 0.2,
        badgeDensity: 0.15,
        largePanelProbability: 0.28,
        emptySpaceProbability: 0.16,
        overlayDensity: 0.06,
      },
      animation: { mode: 'launch', durationMs: 1000, staggerMs: 22, easing: 'easeOutCubic' },
      motion: {
        reveal: { recipe: 'cell-fill', fillMode: 'fade', intensity: 0.55 },
        loop: { mode: 'breathe', intensity: 0.16, durationMs: 5000 },
        transition: { mode: 'colorway-swap' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'linear',
          angle: 180,
          stops: [
            { color: '#60a5fa', offset: 0 },
            { color: '#fcd34d', offset: 0.42 },
            { color: 'transparent', offset: 1 },
          ],
        },
        0.62,
        {
          globalBlendMode: 'soft-light',
          blockShadow: { enabled: true, dx: 0, dy: 3, blur: 10, color: '#00000026' },
        },
      ),
      backgroundMaterial: materialConfig('paper', 0.68, 1, 'multiply'),
      maskOverlay: maskConfig('vignette', 0.68, 0.46),
    },
    export: {
      allowedFormats: ['svg', 'png', 'webp', 'animated-svg', 'json'],
      recommendedFormat: 'png',
      maxWidth: 3200,
      maxHeight: 1800,
    },
  },
  'neon-night': {
    id: 'neon-night',
    name: 'Neon Night',
    lookLabel: 'Neon',
    lookSwatch: 'radial-gradient(circle, #a78bfa 0%, #0f172a 70%)',
    paletteId: 'night-race-neon',
    description: 'Dark social frame with centre glow and punchy motion.',
    patch: {
      canvas: { width: 1080, height: 1080, aspectRatio: '1:1' },
      grid: { cols: 12, rows: 12, cellSize: 90, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.7,
        microDetailDensity: 0.48,
        speedlineDensity: 0.4,
        badgeDensity: 0.28,
        largePanelProbability: 0.34,
        emptySpaceProbability: 0.1,
        overlayDensity: 0.14,
      },
      animation: { mode: 'loop', durationMs: 950, staggerMs: 16, easing: 'easeOutBack' },
      motion: {
        reveal: { recipe: 'glitch-snap', fillMode: 'scale', intensity: 0.78 },
        loop: { mode: 'drift', intensity: 0.3, durationMs: 3800 },
        transition: { mode: 'hard-reindex' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'radial',
          angle: 0,
          stops: [
            { color: '#c4b5fd', offset: 0 },
            { color: 'transparent', offset: 0.8 },
          ],
        },
        0.5,
        {
          globalBlendMode: 'screen',
          blockShadow: { enabled: true, dx: 0, dy: 0, blur: 18, color: '#ffffff26' },
        },
      ),
      backgroundMaterial: materialConfig('fine-noise', 0.34, 0.9, 'screen'),
      maskOverlay: maskConfig('radial-soft', 0.68, 0.36),
    },
    export: {
      allowedFormats: ['png', 'webp', 'animated-svg', 'webm', 'json'],
      recommendedFormat: 'webp',
      maxWidth: 2160,
      maxHeight: 2160,
      maxDurationMs: 12_000,
      animationFps: 24,
    },
  },
  'sunset-story': {
    id: 'sunset-story',
    name: 'Sunset Story',
    lookLabel: 'Sunset',
    lookSwatch: 'linear-gradient(135deg, #fb7185 0%, #fdba74 50%, transparent 100%)',
    paletteId: 'warm-dusk',
    description: 'Warm 9:16 story with a diagonal sunset cast.',
    patch: {
      canvas: { width: 1080, height: 1920, aspectRatio: '9:16' },
      grid: { cols: 9, rows: 16, cellSize: 120, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.64,
        microDetailDensity: 0.4,
        speedlineDensity: 0.28,
        badgeDensity: 0.22,
        largePanelProbability: 0.4,
        emptySpaceProbability: 0.14,
        overlayDensity: 0.1,
      },
      animation: { mode: 'launch', durationMs: 1100, staggerMs: 26, easing: 'easeOutCubic' },
      motion: {
        reveal: { recipe: 'panel-slide', fillMode: 'clip', intensity: 0.7 },
        loop: { mode: 'parallax', intensity: 0.22, durationMs: 4500 },
        transition: { mode: 'wipeout-racing-cut' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'linear',
          angle: 135,
          stops: [
            { color: '#fb7185', offset: 0 },
            { color: '#fdba74', offset: 0.5 },
            { color: 'transparent', offset: 1 },
          ],
        },
        0.48,
        { globalBlendMode: 'soft-light' },
      ),
      backgroundMaterial: materialConfig('paper', 0.44, 1, 'multiply'),
      maskOverlay: maskConfig('vignette', 0.6, 0.46),
    },
    export: {
      allowedFormats: ['png', 'webp', 'animated-svg', 'json'],
      recommendedFormat: 'png',
      maxWidth: 2160,
      maxHeight: 3840,
    },
  },
  'paper-grid': {
    id: 'paper-grid',
    name: 'Paper Grid',
    lookLabel: 'Paper',
    lookSwatch: 'linear-gradient(180deg, #f5f5f4 0%, #e7e5e4 100%)',
    paletteId: 'ink-paper',
    description: 'Editorial print feel with quiet depth and paper-like shadow.',
    patch: {
      canvas: { width: 1400, height: 1000, aspectRatio: 'custom' },
      grid: { cols: 14, rows: 10, cellSize: 100, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.55,
        microDetailDensity: 0.5,
        speedlineDensity: 0.12,
        badgeDensity: 0.18,
        largePanelProbability: 0.25,
        emptySpaceProbability: 0.18,
        overlayDensity: 0.05,
      },
      animation: { mode: 'launch', durationMs: 900, staggerMs: 20, easing: 'easeOutCubic' },
      motion: {
        reveal: { recipe: 'scanline', fillMode: 'clip', intensity: 0.48 },
        loop: { mode: 'none', intensity: 0.1, durationMs: 4000 },
        transition: { mode: 'terminal-refresh' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'linear',
          angle: 200,
          stops: [
            { color: '#d6d3d1', offset: 0 },
            { color: 'transparent', offset: 1 },
          ],
        },
        0.28,
        {
          globalBlendMode: 'multiply',
          blockShadow: { enabled: true, dx: 1, dy: 2, blur: 4, color: '#0000001a' },
        },
      ),
      backgroundMaterial: materialConfig('grid-underlay', 0.56, 1.05, 'multiply'),
      maskOverlay: maskConfig('rounded-frame', 0.48, 0.38, 0.05),
    },
    export: {
      allowedFormats: ['svg', 'png', 'pdf', 'json'],
      recommendedFormat: 'svg',
      maxWidth: 2800,
      maxHeight: 2000,
    },
  },
  'glass-hud': {
    id: 'glass-hud',
    name: 'Glass HUD',
    lookLabel: 'Glass',
    lookSwatch: 'linear-gradient(160deg, #bae6fd 0%, transparent 60%)',
    paletteId: 'frosted-glass',
    description: 'Cool product UI mock with frosted atmosphere.',
    patch: {
      canvas: { width: 1440, height: 900, aspectRatio: '16:9' },
      grid: { cols: 16, rows: 10, cellSize: 90, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.6,
        microDetailDensity: 0.42,
        speedlineDensity: 0.3,
        badgeDensity: 0.26,
        largePanelProbability: 0.38,
        emptySpaceProbability: 0.12,
        overlayDensity: 0.1,
      },
      animation: { mode: 'loop', durationMs: 1000, staggerMs: 18, easing: 'easeInOutCubic' },
      motion: {
        reveal: { recipe: 'data-lock', fillMode: 'fade', intensity: 0.66 },
        loop: { mode: 'drift', intensity: 0.2, durationMs: 4200 },
        transition: { mode: 'grid-reseed' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'linear',
          angle: 155,
          stops: [
            { color: '#7dd3fc', offset: 0 },
            { color: 'transparent', offset: 0.65 },
          ],
        },
        0.36,
        {
          globalBlendMode: 'soft-light',
          blockShadow: { enabled: true, dx: 0, dy: 8, blur: 20, color: '#0ea5e933' },
        },
      ),
      backgroundMaterial: materialConfig('fine-noise', 0.3, 1.15, 'soft-light'),
      maskOverlay: maskConfig('rounded-frame', 0.5, 0.46, 0.07),
    },
    export: {
      allowedFormats: ['svg', 'png', 'webp', 'animated-svg', 'json'],
      recommendedFormat: 'svg',
      maxWidth: 2880,
      maxHeight: 1800,
    },
  },
  'mono-studio': {
    id: 'mono-studio',
    name: 'Mono Studio',
    lookLabel: 'Mono',
    lookSwatch: 'linear-gradient(180deg, #d4d4d8 0%, #71717a 100%)',
    paletteId: 'monochrome',
    description: 'Portfolio black-and-white with restrained zinc atmosphere.',
    patch: {
      canvas: { width: 1600, height: 1200, aspectRatio: 'custom' },
      grid: { cols: 16, rows: 12, cellSize: 100, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.52,
        microDetailDensity: 0.38,
        speedlineDensity: 0.15,
        badgeDensity: 0.12,
        largePanelProbability: 0.3,
        emptySpaceProbability: 0.2,
        overlayDensity: 0.04,
      },
      animation: { mode: 'launch', durationMs: 850, staggerMs: 18, easing: 'easeOutCubic' },
      motion: {
        reveal: { recipe: 'cell-fill', fillMode: 'clip', intensity: 0.5 },
        loop: { mode: 'none', intensity: 0.08, durationMs: 4000 },
        transition: { mode: 'colorway-swap' },
      },
      seamless: { enabled: false, preview: true, mode: 'gutter' },
      visualDepth: visualDepth(
        true,
        {
          type: 'linear',
          angle: 180,
          stops: [
            { color: '#a1a1aa', offset: 0 },
            { color: 'transparent', offset: 0.9 },
          ],
        },
        0.18,
        {
          globalBlendMode: 'multiply',
          blockShadow: { enabled: true, dx: 0, dy: 2, blur: 6, color: '#00000022' },
        },
      ),
      backgroundMaterial: materialConfig('fine-noise', 0.42, 1, 'multiply'),
      maskOverlay: maskConfig('vignette', 0.5, 0.54),
    },
    export: {
      allowedFormats: ['svg', 'png', 'pdf', 'json'],
      recommendedFormat: 'png',
      maxWidth: 3200,
      maxHeight: 2400,
    },
  },
  'mint-seamless': {
    id: 'mint-seamless',
    name: 'Mint Seamless',
    lookLabel: 'Mint',
    lookSwatch: 'linear-gradient(90deg, #6ee7b7 0%, #a7f3d0 50%, transparent 100%)',
    paletteId: 'fresh-mint',
    description: 'Fresh seamless tile with a whisper of mint atmosphere.',
    patch: {
      canvas: { width: 1024, height: 1024, aspectRatio: '1:1' },
      grid: { cols: 16, rows: 16, cellSize: 64, uniformGrid: true, columnWidths: undefined, rowHeights: undefined },
      density: {
        patternDensity: 0.74,
        microDetailDensity: 0.55,
        speedlineDensity: 0.14,
        badgeDensity: 0.12,
        largePanelProbability: 0.2,
        emptySpaceProbability: 0.06,
        overlayDensity: 0.12,
      },
      animation: { mode: 'loop', durationMs: 750, staggerMs: 10, easing: 'easeOutCubic' },
      motion: {
        reveal: { recipe: 'cell-fill', fillMode: 'clip', intensity: 0.32 },
        loop: { mode: 'breathe', intensity: 0.14, durationMs: 5200 },
        transition: { mode: 'grid-reseed' },
      },
      seamless: { enabled: true, preview: true, mode: 'wrap' },
      visualDepth: visualDepth(
        true,
        {
          type: 'linear',
          angle: 90,
          stops: [
            { color: '#6ee7b7', offset: 0 },
            { color: 'transparent', offset: 1 },
          ],
        },
        0.24,
        { globalBlendMode: 'soft-light' },
      ),
      backgroundMaterial: materialConfig('fine-noise', 0.26, 1.25, 'multiply'),
      maskOverlay: maskConfig('none'),
    },
    export: {
      allowedFormats: ['svg', 'png', 'webp', 'css', 'json'],
      recommendedFormat: 'svg',
      maxWidth: 4096,
      maxHeight: 4096,
      requiresSeamless: true,
    },
  },
};

export const USAGE_PRESETS: readonly UsagePreset[] = Object.freeze(
  (Object.keys(PRESETS) as UsagePresetId[]).map((id) => PRESETS[id]),
);

/** Look applied to a blank profile (no draft, no shared link): coloured from the first visit. */
export const FIRST_VISIT_LOOK_ID: UsagePresetId = 'soft-dawn';

/**
 * Starting document for a blank profile. `DEFAULT_CONFIG` itself stays the
 * monochrome baseline because shared links and imports omit fields equal to
 * it; changing it would recolour every 1.3.0 link that kept the default palette.
 */
export function createFirstVisitConfig(defaults: GeneratorConfig): GeneratorConfig {
  return applyUsagePreset(defaults, FIRST_VISIT_LOOK_ID).config;
}

/** First-viewport Create looks. Keep Dawn, its listbox neighbor Neon, and e2e staples. */
export const FEATURED_LOOK_IDS: readonly UsagePresetId[] = [
  'web-hero-loop',
  'seamless-texture',
  'soft-dawn',
  'neon-night',
  'sunset-story',
  'paper-grid',
];

export function looksForCreateGrid(showAll: boolean, selectedId?: string): readonly UsagePreset[] {
  if (showAll) return USAGE_PRESETS;
  const featured = USAGE_PRESETS.filter((preset) => FEATURED_LOOK_IDS.includes(preset.id));
  if (!selectedId || FEATURED_LOOK_IDS.includes(selectedId as UsagePresetId)) return featured;
  const extra = USAGE_PRESETS.find((preset) => preset.id === selectedId);
  return extra ? [...featured, extra] : featured;
}

export function getUsagePreset(id: UsagePresetId): UsagePreset {
  return PRESETS[id];
}

export function isUsagePresetId(value: string): value is UsagePresetId {
  return value in PRESETS;
}

function sectionMatches<T extends object>(config: T, patch: Partial<T>): boolean {
  const values = config as Record<string, unknown>;
  return Object.entries(patch).every(([key, value]) => Object.is(values[key], value));
}

function visualDepthMatches(config: VisualDepthConfig, patch: VisualDepthConfig | undefined): boolean {
  if (!patch) return true;
  if (config.gradientOverlay.enabled !== patch.gradientOverlay.enabled) return false;
  if (config.globalBlendMode !== patch.globalBlendMode) return false;
  if (!Object.is(config.gradientOverlay.opacity, patch.gradientOverlay.opacity)) return false;
  if (config.gradientOverlay.spec.type !== patch.gradientOverlay.spec.type) return false;
  if (config.gradientOverlay.spec.angle !== patch.gradientOverlay.spec.angle) return false;
  const a = config.gradientOverlay.spec.stops;
  const b = patch.gradientOverlay.spec.stops;
  if (a.length !== b.length) return false;
  return a.every((stop, index) => stop.color === b[index]?.color && Object.is(stop.offset, b[index]?.offset));
}

function materialMatches(config: BackgroundMaterialConfig, patch: BackgroundMaterialConfig | undefined): boolean {
  if (!patch) return true;
  return (
    config.kind === patch.kind &&
    Object.is(config.intensity, patch.intensity) &&
    Object.is(config.scale, patch.scale) &&
    config.blendMode === patch.blendMode
  );
}

function maskMatches(config: MaskOverlayConfig, patch: MaskOverlayConfig | undefined): boolean {
  if (!patch) return true;
  return (
    config.kind === patch.kind &&
    Object.is(config.intensity, patch.intensity) &&
    Object.is(config.feather, patch.feather) &&
    Object.is(config.radiusRatio, patch.radiusRatio)
  );
}

/** Returns the preset whose authored fields still match the current config. */
export function findMatchingUsagePresetId(config: GeneratorConfig): UsagePresetId | undefined {
  return USAGE_PRESETS.find(
    ({ patch }) =>
      sectionMatches(config.canvas, patch.canvas) &&
      sectionMatches(config.grid, patch.grid) &&
      sectionMatches(config.density, patch.density) &&
      sectionMatches(config.animation, patch.animation) &&
      sectionMatches(config.seamless, patch.seamless) &&
      sectionMatches(config.motion.reveal, patch.motion.reveal) &&
      sectionMatches(config.motion.loop, patch.motion.loop) &&
      sectionMatches(config.motion.transition, patch.motion.transition) &&
      visualDepthMatches(config.visualDepth, patch.visualDepth) &&
      materialMatches(config.backgroundMaterial, patch.backgroundMaterial) &&
      maskMatches(config.maskOverlay, patch.maskOverlay),
  )?.id;
}

function isLocked(path: string, locks: ReadonlySet<string>): boolean {
  for (const lock of locks) {
    if (path === lock || path.startsWith(`${lock}.`)) return true;
  }
  return false;
}

function mergeSection<T extends Record<string, unknown>>(
  base: T,
  patch: Partial<T>,
  prefix: string,
  locks: ReadonlySet<string>,
  appliedFields: string[],
  skippedFields: string[],
): T {
  const next = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const path = `${prefix}.${key}`;
    if (isLocked(path, locks)) {
      skippedFields.push(path);
      continue;
    }
    (next as Record<string, unknown>)[key] = value;
    appliedFields.push(path);
  }
  return next;
}

/**
 * Applies a usage patch without mutating the source config. Only fields in a
 * preset's patch, plus its suggested palette, are changed; identity, enabled
 * patterns and text remain untouched. When `visualDepth` / `backgroundMaterial` are authored on
 * the preset they are applied wholesale (unless locked). Locked paths are
 * reported instead of being silently overwritten.
 */
export function applyUsagePreset(
  config: GeneratorConfig,
  preset: UsagePresetId | UsagePreset,
  options: ApplyUsagePresetOptions = {},
): UsagePresetApplication {
  const definition = typeof preset === 'string' ? getUsagePreset(preset) : preset;
  const locks = new Set<string>(options.lockedFields ?? []);
  const appliedFields: string[] = [];
  const skippedFields: string[] = [];
  const patch = definition.patch;

  const next: GeneratorConfig = {
    ...config,
    canvas: mergeSection(config.canvas, patch.canvas, 'canvas', locks, appliedFields, skippedFields),
    grid: mergeSection(config.grid, patch.grid, 'grid', locks, appliedFields, skippedFields),
    density: mergeSection(config.density, patch.density, 'density', locks, appliedFields, skippedFields),
    animation: mergeSection(config.animation, patch.animation, 'animation', locks, appliedFields, skippedFields),
    seamless: mergeSection(config.seamless, patch.seamless, 'seamless', locks, appliedFields, skippedFields),
    motion: {
      ...config.motion,
      reveal: mergeSection(
        config.motion.reveal,
        patch.motion.reveal,
        'motion.reveal',
        locks,
        appliedFields,
        skippedFields,
      ),
      loop: mergeSection(config.motion.loop, patch.motion.loop, 'motion.loop', locks, appliedFields, skippedFields),
      transition: mergeSection(
        config.motion.transition,
        patch.motion.transition,
        'motion.transition',
        locks,
        appliedFields,
        skippedFields,
      ),
    },
  };

  if (definition.paletteId) {
    if (isLocked('paletteId', locks)) {
      skippedFields.push('paletteId');
    } else {
      const palette = getPalette(definition.paletteId);
      if (definition.paletteId !== config.paletteId) {
        next.paletteId = definition.paletteId;
        next.resources = { ...config.resources, palette, icons: config.resources?.icons ?? [] };
        appliedFields.push('paletteId');
      }
      // Empty cells show the canvas background; it follows the suggested palette,
      // even when the palette itself was already selected.
      if (next.canvas.background !== palette.colors.canvasBg) {
        next.canvas = { ...next.canvas, background: palette.colors.canvasBg };
        appliedFields.push('canvas.background');
      }
    }
  }

  if (patch.visualDepth) {
    if (isLocked('visualDepth', locks)) {
      skippedFields.push('visualDepth');
    } else {
      next.visualDepth = structuredClone(patch.visualDepth);
      appliedFields.push('visualDepth');
    }
  }

  if (patch.backgroundMaterial) {
    if (isLocked('backgroundMaterial', locks)) {
      skippedFields.push('backgroundMaterial');
    } else {
      next.backgroundMaterial = structuredClone(patch.backgroundMaterial);
      appliedFields.push('backgroundMaterial');
    }
  }

  if (patch.maskOverlay) {
    if (isLocked('maskOverlay', locks)) {
      skippedFields.push('maskOverlay');
    } else {
      next.maskOverlay = structuredClone(patch.maskOverlay);
      appliedFields.push('maskOverlay');
    }
  }

  return { config: next, appliedFields, skippedFields };
}
