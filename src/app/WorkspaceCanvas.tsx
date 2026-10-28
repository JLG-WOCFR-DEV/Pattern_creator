import type { ConfigEditLifecycle } from './config-edit-transaction.js';
import { lazy, Suspense, useCallback, useState } from 'react';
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
import { PixelMotionEditor } from './PixelMotionEditor.js';
import { ContextPreview, type PreviewContext } from './ContextPreview.js';
import { VariantComparator } from './VariantComparator.js';
import type { AppMode, MobileView } from './workspace-types.js';

const AssetGenerator = lazy(() => import('./AssetGenerator.js').then((module) => ({ default: module.AssetGenerator })));
const PaletteEditor = lazy(() => import('./PaletteEditor.js').then((module) => ({ default: module.PaletteEditor })));
const BrandKitSurface = lazy(() => import('./BrandKit.js').then((module) => ({ default: module.BrandKitSurface })));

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
  onSelectPixelState: (id: string) => void;
  onCloseComparator: () => void;
  onClosePaletteEditor: () => void;
  onPaletteChange: (palette?: SceneSpec['palette']) => void;
  onCopySeed: () => void;
  onStatusMessage?: (message: string) => void;
  onRedo: () => void;
  onSelectPalette: (id: string) => void;
  onUndo: () => void;
  scene: SceneSpec;
  previewAnimState: AnimationState;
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
    onPaletteChange,
    onSelectPalette,
    onStatusMessage,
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
      {mode === 'live' && !compareOpen && <ArtworkWorkspace {...props} />}
      {mode === 'live' && compareOpen && (
        <VariantComparator
          config={config}
          onClose={onCloseComparator}
          onChoose={onChooseVariant}
          onStatus={onStatusMessage}
        />
      )}
      {mode === 'asset-generator' && (
        <div {...stylex.props(assetGeneratorContainerStyles.container)}>
          <Suspense
            fallback={
              <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                Loading assets…
              </div>
            }
          >
            <AssetGenerator paletteId={config.paletteId} />
          </Suspense>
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
          <Suspense
            fallback={
              <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                Loading palettes…
              </div>
            }
          >
            <PaletteEditor
              activePaletteId={activePaletteId}
              activePalette={scene.palette}
              onSelect={onSelectPalette}
              onChange={onPaletteChange}
              onClose={onClosePaletteEditor}
            />
          </Suspense>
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
          <Suspense
            fallback={
              <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                Loading brand kit…
              </div>
            }
          >
            <BrandKitSurface onSelectPalette={onSelectPalette} sceneConfig={config} />
          </Suspense>
        </div>
      )}
    </main>
  );
}

function ArtworkWorkspace({
  config,
  contextSvg,
  canRedo,
  canUndo,
  onConfigChange,
  onRedo,
  onUndo,
  onCopySeed,
  onStartCellEditing,
  editLifecycle,
  onSelectPixelState,
  scene,
  previewAnimState,
  previewMountKey,
  seamGrid,
  seamlessPreviewSvg,
  shareView = false,
}: WorkspaceCanvasProps) {
  const [cellEditing, setCellEditing] = useState(false);
  const [pixelEditing, setPixelEditing] = useState(false);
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
  return (
    <>
      {(previewContext === 'artwork' || shareView) && (
        <CanvasViewport
          editing={cellEditing && !shareView}
          selectedCellId={selectedCell?.id}
          onSelectCell={selectCell}
          animState={previewAnimState}
          ariaLabel={`Generated ${config.canvas.width} by ${config.canvas.height} pattern with ${scene.blocks.length} elements`}
          canRedo={canRedo}
          canUndo={canUndo}
          mountKey={previewMountKey}
          onRedo={onRedo}
          onUndo={onUndo}
          scene={scene}
          seamGrid={seamGrid}
          svg={seamlessPreviewSvg}
        />
      )}
      {!shareView && (
        <>
          <div {...stylex.props(studioStyles.viewControls)}>
            <select
              aria-label="Preview context"
              value={previewContext}
              onChange={(event) => {
                setPreviewContext(event.target.value as PreviewContext);
                setCellEditing(false);
                setPixelEditing(false);
              }}
              {...stylex.props(inputStyles.textInput, studioStyles.contextSelect)}
            >
              <option value="artwork">Artwork</option>
              <option value="hero">Hero with text</option>
              <option value="social">Social post</option>
              <option value="repeat">Repeating background</option>
            </select>
            {previewContext === 'artwork' && (
              <>
                <Button
                  {...stylex.props(buttonStyles.base, cellEditing && buttonStyles.active)}
                  aria-pressed={cellEditing}
                  onClick={() => {
                    if (!cellEditing) onStartCellEditing();
                    setPixelEditing(false);
                    setCellEditing((editing) => !editing);
                  }}
                >
                  Edit cells
                </Button>
                <Button
                  {...stylex.props(buttonStyles.base, pixelEditing && buttonStyles.active)}
                  aria-pressed={pixelEditing}
                  onClick={() => {
                    if (!pixelEditing) onStartCellEditing();
                    setCellEditing(false);
                    setPixelEditing((editing) => !editing);
                  }}
                >
                  Pixel motion
                </Button>
              </>
            )}
          </div>
          {previewContext !== 'artwork' && <ContextPreview svg={contextSvg} context={previewContext} />}
          {cellEditing && (
            <CellEditor
              config={config}
              scene={scene}
              selected={selectedCell}
              onSelect={selectCell}
              onChange={onConfigChange}
              onClose={() => setCellEditing(false)}
            />
          )}
          {pixelEditing && (
            <PixelMotionEditor
              config={config}
              palette={scene.palette}
              editLifecycle={editLifecycle}
              onSelectState={onSelectPixelState}
              onChange={onConfigChange}
              onClose={() => setPixelEditing(false)}
            />
          )}
        </>
      )}
      {previewContext === 'artwork' && (
        <div {...appendClassName(stylex.props(appStyles.infoOverlay), 'info-overlay')}>
          <span>
            {config.canvas.width}×{config.canvas.height}
          </span>
          <span>{scene.blocks.length} blocks</span>
          <span>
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
      )}
    </>
  );
}
