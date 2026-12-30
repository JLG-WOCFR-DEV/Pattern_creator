import type { ImportedIcon } from '../utils/svg-parser.js';

export type DocumentResources = {
  palette: PaletteSpec;
  icons: ImportedIcon[];
  /** Selection order preserves seeded layouts independently of the local library. */
  patternOrder?: string[];
};

export type ColorRole =
  | 'canvasBg'
  | 'panelBg'
  | 'panelBgAlt'
  | 'foreground'
  | 'mutedText'
  | 'accentA'
  | 'accentB'
  | 'accentC'
  | 'warning'
  | 'line'
  | 'shadow'
  | 'glow';

export type PaletteSpec = {
  id: string;
  name: string;
  colors: Record<ColorRole, string>;
};

export type CanvasSpec = {
  width: number;
  height: number;
  aspectRatio: '16:9' | '9:16' | '1:1' | 'custom';
  background: string;
};

export type GridSpec = {
  cols: number;
  rows: number;
  cellSize: number;
  showGrid: boolean;
  gridColor: string;
  gridOpacity: number;
  uniformGrid: boolean;
  columnWidths?: number[];
  rowHeights?: number[];
};

export type CellRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Span = {
  colSpan: number;
  rowSpan: number;
};

export type PatternCategory =
  | 'speed'
  | 'corporate'
  | 'tactical'
  | 'schematic'
  | 'typographic'
  | 'signal'
  | 'material'
  | 'badge';

export type RevealMode =
  | 'cell-fill'
  | 'racing-wipe'
  | 'scanline'
  | 'terminal-boot'
  | 'data-lock'
  | 'glitch-snap'
  | 'radial-burst'
  | 'panel-slide';

export type TransitionMode =
  | 'hard-reindex'
  | 'wipeout-racing-cut'
  | 'terminal-refresh'
  | 'grid-reseed'
  | 'colorway-swap'
  | 'depth-parallax-shift';

export type MotionFillMode = 'clip' | 'fade' | 'scale' | 'draw' | 'mixed';
export type MotionLoopMode = 'none' | 'drift' | 'breathe' | 'rotate' | 'parallax' | 'tile-cycle' | 'morph';
export type TileCycleTransition = 'wipe' | 'morph';
export type MorphSpringPreset = 'snappy' | 'smooth' | 'bouncy';

/** How the grid appears. Independent of icon pack (static Phosphor vs ItsHover). */
export type MotionPlacement = 'instant' | 'reveal';

export type MotionConfig = {
  seed: string;
  /** Instant places every cell at once. Reveal plays the entrance recipe. */
  placement: MotionPlacement;
  reveal: {
    recipe: RevealMode;
    fillMode: MotionFillMode;
    intensity: number;
  };
  loop: {
    mode: MotionLoopMode;
    intensity: number;
    durationMs: number;
    /** How tile-cycle replaces faces: vertical wipe reel (default) or in-place shape morph. */
    tileTransition?: TileCycleTransition;
    /** Spring feel for morph loop and tile-cycle morph transitions. */
    morphSpring?: MorphSpringPreset;
  };
  transition: {
    mode: TransitionMode;
  };
};

export type LayerSpec = {
  id: string;
  name: string;
  zIndex: number;
  depth: number;
  parallax: number;
  visible: boolean;
  /** 0–1; multiplies the layer group in the SVG renderer. */
  opacity: number;
  blendMode: BlendMode;
};

export type LayerConfig = {
  id: string;
  name: string;
  visible: boolean;
  zIndex: number;
  depth: number;
  parallax: number;
  opacity: number;
  blendMode: BlendMode;
};

export type BlockAnimationSpec = {
  delayMs: number;
  durationMs: number;
  revealDirection: 'left' | 'right' | 'top' | 'bottom' | 'center' | 'random';
  fillMode: 'clip' | 'scale' | 'fade' | 'draw';
};

export type PatternBlockSpec = {
  /** Keeps a pinned motif's internal random geometry stable across generations. */
  renderSeed?: string;
  id: string;
  patternId: string;
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
  layerId: string;
  rotation: 0 | 90 | 180 | 270;
  flipX: boolean;
  flipY: boolean;
  variant: number;
  colorRoles: {
    background: ColorRole;
    foreground: ColorRole;
    accent?: ColorRole;
  };
  animation: BlockAnimationSpec;
  depth?: DepthSpec;
  overlayPatternId?: string;
  overlayVariant?: number;
  overlayRotation?: 0 | 90 | 180 | 270;
};

export type TextBlockSpec = {
  id: string;
  text: string;
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
  layerId: string;
  fontFamily: string;
  fontWeight: number;
  align: 'left' | 'center' | 'right';
  valign: 'top' | 'middle' | 'bottom';
  colorRole: ColorRole;
  backgroundRole?: ColorRole;
  reserved: boolean;
  allowPatternBehind: boolean;
  uppercase: boolean;
  fontSize: number;
  letterSpacing: number;
  textMode: 'full' | 'padded' | 'caps-full';
  paddingY?: number;
  stroke?: string;
  strokeWidth?: number;
  glow?: boolean;
  glowColor?: string;
  glowBlur?: number;
};

export type DepthSpec = {
  z: number;
  extrusionDepth: number;
  parallaxFactor: number;
  castShadow: boolean;
  receiveShadow: boolean;
};

export type RevealDirection =
  | 'left-to-right'
  | 'right-to-left'
  | 'top-to-bottom'
  | 'bottom-to-top'
  | 'center-horizontal'
  | 'center-vertical';

export type AnimationSpec = {
  mode: 'none' | 'launch' | 'regenerate' | 'loop';
  durationMs: number;
  staggerMs: number;
  easing:
    | 'linear'
    | 'easeOutCubic'
    | 'easeInOutCubic'
    | 'easeOutBack'
    | 'easeInOutBack'
    | 'easeOutElastic'
    | 'easeOutBounce'
    | 'easeInOutExpo';
};

export type SceneSpec = {
  resources?: DocumentResources;
  id: string;
  seed: string;
  canvas: CanvasSpec;
  grid: GridSpec;
  palette: PaletteSpec;
  layers: LayerSpec[];
  blocks: PatternBlockSpec[];
  textBlocks: TextBlockSpec[];
  animation: AnimationSpec;
  pixelMotion?: PixelMotionConfig;
};

export type AnimatedIconTrigger = 'hover' | 'once' | 'auto';
export type PhosphorWeight = 'thin' | 'light' | 'regular' | 'bold' | 'fill';

export type PatternPackId = 'phosphor-system' | 'itshover' | 'custom';

/** Compact pack form (schema v9). `enabledPatterns` is the derived runtime pool. */
export type PatternSet = {
  pack: PatternPackId;
  exclude: string[];
  extra: string[];
};

export type GenerationLocks = {
  format: boolean;
  palette: boolean;
  patterns: boolean;
  placement: boolean;
  /** Absent means locked: documents made before compositions keep their layout when generating. */
  composition?: boolean;
};
export type CompositionKind = 'cluster' | 'focal' | 'bands' | 'fade';
export type PatternPlacement = Pick<PatternBlockSpec, 'col' | 'row' | 'colSpan' | 'rowSpan'>;
export type CellEdit = { block: PatternBlockSpec; pinned: boolean };

export type PixelMotionEasing = 'linear' | 'ease-out' | 'ease-in-out';
/** How a group changes color between two states: at once halfway, or gradually over the transition. */
export type PixelColorTransition = 'cut' | 'fade';
export type PixelMotionStagger = 'together' | 'forward' | 'reverse' | 'random';

export type PixelCell = {
  id: string;
  /** Column offset from the owning group's pose. */
  col: number;
  /** Row offset from the owning group's pose. */
  row: number;
  colorRole: ColorRole;
};

export type PixelGroup = {
  id: string;
  name: string;
  cells: PixelCell[];
};

export type PixelGroupPose = {
  groupId: string;
  col: number;
  row: number;
  visible: boolean;
  /** Optional state-specific recolor for the complete group. */
  colorRole?: ColorRole;
};

export type PixelMotionState = {
  id: string;
  name: string;
  /** Time the composition stays fully settled before moving to the next state. */
  holdMs: number;
  /** Time used to enter this state from the previous state. */
  transitionMs: number;
  easing: PixelMotionEasing;
  stagger: PixelMotionStagger;
  poses: PixelGroupPose[];
};

export type PixelMotionConfig = {
  enabled: boolean;
  groups: PixelGroup[];
  states: PixelMotionState[];
  activeStateId: string;
  fps: 30;
  loop: boolean;
  /** Absent in sequences drawn before 1.6.0, which cut. */
  colorTransition?: PixelColorTransition;
};

export type DensityConfig = {
  patternDensity: number;
  microDetailDensity: number;
  speedlineDensity: number;
  badgeDensity: number;
  largePanelProbability: number;
  emptySpaceProbability: number;
  overlayDensity: number;
};

export type GeneratorConfig = {
  generationLocks?: GenerationLocks;
  /** How motifs are distributed. Absent means the original even spread. */
  composition?: CompositionKind;
  lockedPlacements?: PatternPlacement[];
  lockedTextPlacements?: PatternPlacement[];
  cellEdits?: CellEdit[];
  resources?: DocumentResources;
  seed: string;
  iconMode: 'simple' | 'animated';
  phosphorWeight: PhosphorWeight;
  canvas: CanvasSpec;
  grid: GridSpec;
  paletteId: string;
  artDirectionPresetId: string;
  enabledPatterns: string[];
  patternSet?: PatternSet;
  cellBackground: {
    enabled: boolean;
    colorRole: ColorRole;
    opacity: number;
  };
  cellAnimation: {
    enabled: boolean;
    mode: 'all' | 'random';
    randomProbability: number;
    direction: RevealDirection | 'random';
    randomDirections: RevealDirection[];
    staggerMode: 'linear' | 'center-out' | 'outside-in' | 'random' | 'diagonal' | 'spiral' | 'columns' | 'rows';
    durationMs: number;
    staggerMs: number;
  };
  density: DensityConfig;
  text: TextConfig;
  animation: AnimationConfig;
  motion: MotionConfig;
  pixelMotion: PixelMotionConfig;
  animatedIconTrigger: AnimatedIconTrigger;
  animatedIconPause: number;
  uniqueIcons: boolean;
  seamless: SeamlessConfig;
  visualDepth: VisualDepthConfig;
  /**
   * Deterministic underlay texture (paper / noise / grid) drawn under patterns.
   * Decorative only — does not affect occupancy or pattern placement.
   */
  backgroundMaterial: BackgroundMaterialConfig;
  /**
   * Attention mask / soft frame drawn above patterns (vignette, radial soft, rounded frame).
   * Distinct from gradientOverlay (colour atmosphere) and backgroundMaterial (texture).
   */
  maskOverlay: MaskOverlayConfig;
  layers: LayerConfig[];
};

export type BackgroundMaterialKind = 'none' | 'paper' | 'fine-noise' | 'grid-underlay' | 'dot-screen';

export type BackgroundMaterialConfig = {
  kind: BackgroundMaterialKind;
  /** Overall strength of the material layer (0–1). */
  intensity: number;
  /** Tile scale factor; higher = larger pattern period. */
  scale: number;
  blendMode: BlendMode;
};

export type MaskOverlayKind = 'none' | 'vignette' | 'radial-soft' | 'rounded-frame';

export type MaskOverlayConfig = {
  kind: MaskOverlayKind;
  /** Strength of the darkened frame / edges (0–1). */
  intensity: number;
  /** Softness of the falloff (0–1); higher = gentler edge. */
  feather: number;
  /** For rounded-frame: corner radius as a fraction of the short canvas side. */
  radiusRatio: number;
};

/**
 * Makes the exported artwork safe to repeat as a CSS background.
 * - `gutter` (default): quiet uniform edge — 1.0 behaviour, bit-stable.
 * - `wrap`: dual-stamps primitives near edges so CSS repeat hides seams better.
 */
export type SeamlessMode = 'gutter' | 'wrap';

export type SeamlessConfig = {
  enabled: boolean;
  preview: boolean;
  /** Edge strategy when seamless is enabled. Defaults to gutter. */
  mode: SeamlessMode;
};

export type TextConfig = {
  enabled: boolean;
  value: string;
  placement: 'manual' | 'random' | 'preset';
  preset?:
    | 'top-left'
    | 'center'
    | 'bottom-right'
    | 'left-column'
    | 'full-width-top'
    | 'full-width-bottom'
    | 'top-center'
    | 'bottom-center';
  manual?: {
    col: number;
    row: number;
    colSpan: number;
    rowSpan: number;
  };
  uppercase: boolean;
  maxFontSize: number;
  minFontSize: number;
  letterSpacing: number;
  textMode: 'full' | 'padded' | 'caps-full';
  paddingY: number;
  fontFamily: string;
  align: 'left' | 'center' | 'right';
  valign: 'top' | 'middle' | 'bottom';
  showBackground: boolean;
  fontWeight: number;
  colorRole: ColorRole | 'auto';
  strokeColor: string;
  strokeWidth: number;
  glowEnabled: boolean;
  glowColor: string;
  glowBlur: number;
  textCount: number;
};

export type AnimationConfig = {
  mode: 'none' | 'launch' | 'regenerate' | 'loop';
  durationMs: number;
  staggerMs: number;
  easing:
    | 'linear'
    | 'easeOutCubic'
    | 'easeInOutCubic'
    | 'easeOutBack'
    | 'easeInOutBack'
    | 'easeOutElastic'
    | 'easeOutBounce'
    | 'easeInOutExpo';
};

export type GradientStop = {
  color: string;
  offset: number;
};

export type GradientSpec = {
  type: 'linear' | 'radial';
  angle: number;
  stops: [GradientStop, GradientStop, ...GradientStop[]];
};

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'color-dodge'
  | 'color-burn'
  | 'soft-light'
  | 'hard-light'
  | 'difference'
  | 'exclusion';

export type DropShadowSpec = {
  enabled: boolean;
  dx: number;
  dy: number;
  blur: number;
  color: string;
};

export type VisualDepthConfig = {
  gradientOverlay: {
    enabled: boolean;
    spec: GradientSpec;
    opacity: number;
  };
  globalBlendMode: BlendMode;
  blockShadow: DropShadowSpec;
  textShadow: DropShadowSpec;
};

export type ArtDirectionPreset = {
  id: string;
  name: string;
  paletteIds: string[];
  composition: {
    negativeSpaceRatio: [number, number];
    largePanelProbability: number;
    microDetailDensity: number;
    asymmetryBias: number;
    diagonalBias: number;
    horizontalSpeedBias: number;
    maxAccentColorsPerScene: number;
  };
  patternWeights: Partial<Record<PatternCategory, number>>;
  typography: {
    headlineScale: [number, number];
    microTypeScale: [number, number];
    uppercaseRatio: number;
    letterSpacingEm: [number, number];
    useCondensedFallback: boolean;
    useMonoForMicrocopy: boolean;
  };
  animation: {
    preferredReveals: RevealMode[];
    transitionModes: TransitionMode[];
    staggerStrategy: 'scanline' | 'radial' | 'racing-wipe' | 'random-grid';
  };
  threeD: {
    depthProfile: 'flat-poster' | 'parallax-panels' | 'extruded-decals';
    maxDepthLayers: number;
    cameraMotionIntensity: number;
  };
};

export type VectorPrimitive =
  | RectPrimitive
  | CirclePrimitive
  | LinePrimitive
  | PolygonPrimitive
  | PathPrimitive
  | TextPrimitive;

export type RectPrimitive = {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  rx?: number;
  transform?: string;
  className?: string;
};

export type CirclePrimitive = {
  type: 'circle';
  cx: number;
  cy: number;
  r: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  strokeDasharray?: string;
  transform?: string;
  className?: string;
};

export type LinePrimitive = {
  type: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  strokeLinecap?: 'round' | 'square' | 'butt';
  strokeDasharray?: string;
  transform?: string;
};

export type PolygonPrimitive = {
  type: 'polygon';
  points: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  transform?: string;
};

export type PathPrimitive = {
  type: 'path';
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  strokeLinecap?: 'round' | 'square' | 'butt';
  transform?: string;
  className?: string;
};

export type TextPrimitive = {
  type: 'text';
  x: number;
  y: number;
  value: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fill?: string;
  opacity?: number;
  letterSpacing?: number;
  textAnchor?: 'start' | 'middle' | 'end';
  dominantBaseline?: 'auto' | 'middle' | 'hanging';
  transform?: string;
};

export type PatternRenderContext = {
  width: number;
  height: number;
  variant: number;
  rotation: number;
  colorRoles: PatternBlockSpec['colorRoles'];
  palette: PaletteSpec;
  seed: string;
  rng: () => number;
};

export type PatternDefinition = {
  id: string;
  label: string;
  category: PatternCategory;
  weight: number;
  allowedSpans: Span[];
  supportsRotation: boolean;
  supportsFlip: boolean;
  render: (ctx: PatternRenderContext) => VectorPrimitive[];
  /** Optional CSS animation data for animated icon patterns */
  cssAnimation?: {
    iconId: string;
    animType: 'pulse' | 'float' | 'shake' | 'spin' | 'none';
    duration: number;
    viewBox: string;
    /** Per-path ItsHover motions; when present they replace the simplified group animType. */
    motions?: Array<{
      className: string;
      name: string;
      keyframes: string;
      duration: number;
    }>;
  };
};

export type OccupancyCell = {
  occupied: boolean;
  reservedBy?: string;
};
