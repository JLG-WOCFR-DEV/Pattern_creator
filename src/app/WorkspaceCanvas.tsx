import type { ConfigEditLifecycle } from './config-edit-transaction.js';
import { Suspense, useCallback, useState, useSyncExternalStore } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import { retryableLazy } from './components/retryable-lazy.js';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig, SceneSpec } from '../generator/types.js';
import type { AnimationState } from '../renderers/svg/SvgRenderer.js';
import {
  appStyles,
  assetGeneratorContainerStyles,
  paletteEditorContainerStyles,
  buttonStyles,
  inputStyles,
} from '../styles/components.stylex';
import { workspaceStyles } from '../styles/workspace.stylex';
import { studioStyles } from '../styles/studio.stylex';
import { appendClassName } from './append-class-name.js';
import { CanvasViewport } from './CanvasViewport.js';
import { CellEditor } from './CellEditor.js';
import { MotionTransport, type TransportProps } from './motion/MotionTransport.js';
import { ContextPreview, type PreviewContext } from './ContextPreview.js';
import { variantComparator } from './lazy-surfaces.js';
import { LIGHT_PREVIEW_FPS, type PerformanceMode, type ResolvedPerformanceMode } from './performance-mode.js';
import type { AppMode, MobileView } from './workspace-types.js';

const assetGenerator = retryableLazy(() => import('./AssetGenerator.js').then((module) => module.AssetGenerator));
const paletteEditor = retryableLazy(() => import('./PaletteEditor.js').then((module) => module.PaletteEditor));
const brandKit = retryableLazy(() => import('./BrandKit.js').then((module) => module.BrandKitSurface));
const VariantComparator = variantComparator.Surface;
const AssetGeneratorSurface = assetGenerator.Surface;
const PaletteEditorSurface = paletteEditor.Surface;
const BrandKitPanel = brandKit.Surface;

interface WorkspaceCanvasProps {
  activePaletteId: string;
  canRedo: boolean;
  canUndo: boolean;
  compareOpen: boolean;
  config: GeneratorConfig;
  contextSvg: string;
  mobileView: MobileView;
  mode: AppMode;
  onChooseVariant: (config: GeneratorConfig) => void;
  onConfigChange: (config: GeneratorConfig) => void;
  onStartCellEditing: () => void;
  editLifecycle: ConfigEditLifecycle;
  /** Present in Motion mode: the transport docked under the canvas. */
  transport?: Omit<TransportProps, 'config' | 'palette'>;
  onCloseComparator: () => void;
  onClosePaletteEditor: () => void;
  /** Leave a failed surface: back to the Create canvas. */
  onBackToCreate: () => void;
  onPaletteChange: (palette?: SceneSpec['palette']) => void;
  onCopySeed: () => void;
  onStatusMessage?: (message: string) => void;
  onRedo: () => void;
  onSelectPalette: (id: string) => void;
  onUndo: () => void;
  scene: SceneSpec;
  previewAnimState: AnimationState;
  isPlaying?: boolean;
  subscribePreviewFrame?: (listener: (animState: AnimationState) => void) => () => void;
  performanceMode: PerformanceMode;
  resolvedPerformanceMode: ResolvedPerformanceMode;
  onCyclePerformanceMode: () => void;
  previewMountKey: string;
  seamGrid: { enabled: boolean; repeats: number; tileHeight: number; tileWidth: number };
  seamlessPreviewSvg: string;
  shareView?: boolean;
}

export function WorkspaceCanvas(props: WorkspaceCanvasProps) {
  const {
    activePaletteId,
    compareOpen,
    config,
    mobileView,
    mode,
    onChooseVariant,
    onCloseComparator,
    onClosePaletteEditor,
    onBackToCreate,
    onPaletteChange,
    onSelectPalette,
    onStatusMessage,
    resolvedPerformanceMode,
    scene,
    seamlessPreviewSvg,
    shareView = false,
  } = props;
  return (
    <main
      id="main-content"
      {...stylex.props(
        appStyles.canvasArea,
        shareView && workspaceStyles.shareViewCanvas,
        mobileView === 'controls' && workspaceStyles.mobileHidden,
      )}
    >
      {(mode === 'motion' || (mode === 'live' && !compareOpen)) && <ArtworkWorkspace {...props} />}
      {mode === 'live' && compareOpen && (
        <ErrorBoundary
          kind="surface"
          name="Compare"
          onRetry={variantComparator.retry}
          onLeave={onCloseComparator}
          leaveLabel="Back to canvas"
        >
          <Suspense
            fallback={
              <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                Loading variants…
              </div>
            }
          >
            <VariantComparator
              config={config}
              onClose={onCloseComparator}
              onChoose={onChooseVariant}
              onStatus={onStatusMessage}
              performanceMode={resolvedPerformanceMode}
            />
          </Suspense>
        </ErrorBoundary>
      )}
      {mode === 'asset-generator' && (
        <div {...stylex.props(assetGeneratorContainerStyles.container)}>
          <ErrorBoundary
            kind="surface"
            name="Asset Generator"
            onRetry={assetGenerator.retry}
            onLeave={onBackToCreate}
            leaveLabel="Back to Create"
          >
            <Suspense
              fallback={
                <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                  Loading assets…
                </div>
              }
            >
              <AssetGeneratorSurface paletteId={config.paletteId} />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
      {mode === 'palette-editor' && (
        <div {...stylex.props(paletteEditorContainerStyles.container)}>
          <div {...stylex.props(studioStyles.mobileEditorMini)}>
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(seamlessPreviewSvg)}`}
              alt="Current creation preview"
              {...stylex.props(studioStyles.mobileMini)}
            />
          </div>
          <ErrorBoundary
            kind="surface"
            name="Palette Editor"
            onRetry={paletteEditor.retry}
            onLeave={onBackToCreate}
            leaveLabel="Back to Create"
          >
            <Suspense
              fallback={
                <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                  Loading palettes…
                </div>
              }
            >
              <PaletteEditorSurface
                activePaletteId={activePaletteId}
                activePalette={scene.palette}
                onSelect={onSelectPalette}
                onChange={onPaletteChange}
                onClose={onClosePaletteEditor}
              />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
      {mode === 'brand-kit' && (
        <div {...stylex.props(paletteEditorContainerStyles.container)}>
          <div {...stylex.props(studioStyles.mobileEditorMini)}>
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(seamlessPreviewSvg)}`}
              alt="Current creation preview"
              {...stylex.props(studioStyles.mobileMini)}
            />
          </div>
          <ErrorBoundary
            kind="surface"
            name="Brand Kit"
            onRetry={brandKit.retry}
            onLeave={onBackToCreate}
            leaveLabel="Back to Create"
          >
            <Suspense
              fallback={
                <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                  Loading brand kit…
                </div>
              }
            >
              <BrandKitPanel onSelectPalette={onSelectPalette} sceneConfig={config} />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
    </main>
  );
}

const NARROW_CANVAS_QUERY = '(max-width: 480px)';
const subscribeNarrow = (notify: () => void) => {
  const media = window.matchMedia(NARROW_CANVAS_QUERY);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};
const isNarrow = () => window.matchMedia(NARROW_CANVAS_QUERY).matches;

function performanceModeLabel(mode: PerformanceMode): string {
  if (mode === 'light') return 'Preview: Light';
  if (mode === 'full') return 'Preview: Full';
  return 'Preview: Auto';
}

function performanceModeTitle(mode: PerformanceMode, resolved: ResolvedPerformanceMode): string {
  if (mode === 'light') {
    return `Light preview (${LIGHT_PREVIEW_FPS} fps cap for smaller machines). Exports stay full quality. Click to switch to Full.`;
  }
  if (mode === 'full') {
    return 'Full preview frame rate. Exports stay full quality. Click to switch to Auto.';
  }
  const active = resolved === 'light' ? `Light (${LIGHT_PREVIEW_FPS} fps)` : 'Full';
  return `Automatic preview speed (currently ${active}). Exports stay full quality. Click to switch to Light.`;
}

/** Canvas view options. They take their own row; under 480 px they fold into a View menu. */
function CanvasBar({
  previewContext,
  setPreviewContext,
  cellEditing,
  onToggleCellEditing,
  performanceMode,
  resolvedPerformanceMode,
  onCyclePerformanceMode,
}: {
  previewContext: PreviewContext;
  setPreviewContext: (context: PreviewContext) => void;
  cellEditing: boolean;
  onToggleCellEditing: () => void;
  performanceMode: PerformanceMode;
  resolvedPerformanceMode: ResolvedPerformanceMode;
  onCyclePerformanceMode: () => void;
}) {
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow, () => false);
  const perfTitle = performanceModeTitle(performanceMode, resolvedPerformanceMode);
  const controls = (
    <div {...stylex.props(studioStyles.viewControls)}>
      <select
        aria-label="Preview context"
        value={previewContext}
        onChange={(event) => setPreviewContext(event.target.value as PreviewContext)}
        {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect, studioStyles.contextSelect)}
      >
        <option value="artwork">Artwork</option>
        <option value="hero">Hero with text</option>
        <option value="social">Social post</option>
        <option value="repeat">Repeating background</option>
      </select>
      {previewContext === 'artwork' && (
        <Button
          {...stylex.props(buttonStyles.base, cellEditing && buttonStyles.active)}
          aria-pressed={cellEditing}
          onClick={onToggleCellEditing}
        >
          Edit cells
        </Button>
      )}
      <Button
        {...stylex.props(
          buttonStyles.base,
          buttonStyles.ghost,
          resolvedPerformanceMode === 'light' && buttonStyles.active,
        )}
        aria-pressed={resolvedPerformanceMode === 'light'}
        aria-label={perfTitle}
        title={perfTitle}
        onClick={onCyclePerformanceMode}
      >
        {performanceModeLabel(performanceMode)}
      </Button>
    </div>
  );
  if (!narrow) return controls;
  return (
    <details aria-label="Canvas view" {...stylex.props(studioStyles.viewMenu)}>
      <summary {...stylex.props(studioStyles.viewMenuSummary)}>
        View{previewContext === 'artwork' ? '' : ' · preview'}
        {cellEditing ? ' · editing cells' : ''}
      </summary>
      {controls}
    </details>
  );
}

function ArtworkWorkspace({
  config,
  contextSvg,
  canRedo,
  canUndo,
  isPlaying,
  onConfigChange,
  onCyclePerformanceMode,
  onRedo,
  onUndo,
  onCopySeed,
  onStartCellEditing,
  performanceMode,
  resolvedPerformanceMode,
  scene,
  previewAnimState,
  previewMountKey,
  seamGrid,
  seamlessPreviewSvg,
  shareView = false,
  subscribePreviewFrame,
  transport,
}: WorkspaceCanvasProps) {
  const [cellEditing, setCellEditing] = useState(false);
  const [previewContext, setPreviewContext] = useState<PreviewContext>('artwork');
  const [selectedPosition, setSelectedPosition] = useState<{ col: number; row: number } | null>(null);
  const selectedCell = scene.blocks.find(
    (block) =>
      block.patternId !== 'cell-background' &&
      block.col === selectedPosition?.col &&
      block.row === selectedPosition?.row,
  );
  const selectCell = useCallback(
    (id: string) => {
      const block = scene.blocks.find((item) => item.id === id);
      if (block) setSelectedPosition({ col: block.col, row: block.row });
    },
    [scene],
  );
  const info = (
    <div {...appendClassName(stylex.props(appStyles.infoOverlay), 'info-overlay')}>
      <span {...stylex.props(studioStyles.infoStat)}>
        {config.canvas.width}×{config.canvas.height}
      </span>
      <span {...stylex.props(studioStyles.infoStat)}>{scene.blocks.length} blocks</span>
      <span {...stylex.props(studioStyles.infoStat)}>
        {config.grid.cols}×{config.grid.rows} grid
      </span>
      <button
        type="button"
        {...stylex.props(appStyles.infoOverlaySeed)}
        onClick={onCopySeed}
        title="Copy seed"
        aria-label={`Copy seed ${config.seed}`}
      >
        {config.seed}
      </button>
    </div>
  );
  return (
    <div {...stylex.props(studioStyles.artworkLayout)}>
      {!shareView && (
        <CanvasBar
          previewContext={previewContext}
          setPreviewContext={(context) => {
            setPreviewContext(context);
            setCellEditing(false);
          }}
          cellEditing={cellEditing}
          onToggleCellEditing={() => {
            if (!cellEditing) onStartCellEditing();
            setCellEditing((editing) => !editing);
          }}
          performanceMode={performanceMode}
          resolvedPerformanceMode={resolvedPerformanceMode}
          onCyclePerformanceMode={onCyclePerformanceMode}
        />
      )}
      {previewContext === 'artwork' || shareView ? (
        <CanvasViewport
          editing={cellEditing && !shareView}
          selectedCellId={selectedCell?.id}
          onSelectCell={selectCell}
          animState={previewAnimState}
          isPlaying={isPlaying}
          subscribePreviewFrame={subscribePreviewFrame}
          ariaLabel={`Generated ${config.canvas.width} by ${config.canvas.height} pattern with ${scene.blocks.length} elements`}
          canRedo={canRedo}
          canUndo={canUndo}
          mountKey={previewMountKey}
          onRedo={onRedo}
          onUndo={onUndo}
          scene={scene}
          seamGrid={seamGrid}
          svg={seamlessPreviewSvg}
          info={info}
        />
      ) : (
        <div {...stylex.props(studioStyles.artworkStage)}>
          <ContextPreview svg={contextSvg} context={previewContext} />
        </div>
      )}
      {!shareView && cellEditing && (
        <CellEditor
          config={config}
          scene={scene}
          selected={selectedCell}
          onSelect={selectCell}
          onChange={onConfigChange}
          onClose={() => setCellEditing(false)}
        />
      )}
      {!shareView && transport && <MotionTransport config={config} palette={scene.palette} {...transport} />}
    </div>
  );
}
