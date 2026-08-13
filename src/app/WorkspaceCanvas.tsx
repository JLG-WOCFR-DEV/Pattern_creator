import { lazy, Suspense } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig, SceneSpec } from '../generator/types.js';
import type { AnimationState } from '../renderers/svg/SvgRenderer.js';
import { appStyles, assetGeneratorContainerStyles, paletteEditorContainerStyles } from '../styles/components.stylex';
import { workspaceStyles } from '../styles/workspace.stylex';
import { appendClassName } from './append-class-name.js';
import { CanvasViewport } from './CanvasViewport.js';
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
  mobileView: MobileView;
  mode: AppMode;
  onChooseVariant: (config: GeneratorConfig) => void;
  onCloseComparator: () => void;
  onClosePaletteEditor: () => void;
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
}

export function WorkspaceCanvas({
  activePaletteId,
  canRedo,
  canUndo,
  compareOpen,
  config,
  mobileView,
  mode,
  onChooseVariant,
  onCloseComparator,
  onClosePaletteEditor,
  onCopySeed,
  onRedo,
  onSelectPalette,
  onStatusMessage,
  onUndo,
  scene,
  previewAnimState,
  previewMountKey,
  seamGrid,
  seamlessPreviewSvg,
}: WorkspaceCanvasProps) {
  return (
    <main
      id="main-content"
      {...stylex.props(appStyles.canvasArea, mobileView === 'controls' && workspaceStyles.mobileHidden)}
    >
      {mode === 'live' && !compareOpen && (
        <CanvasViewport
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
          <Suspense
            fallback={
              <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                Loading palettes…
              </div>
            }
          >
            <PaletteEditor
              activePaletteId={activePaletteId}
              onSelect={onSelectPalette}
              onChange={() => {}}
              onClose={onClosePaletteEditor}
            />
          </Suspense>
        </div>
      )}
      {mode === 'brand-kit' && (
        <div {...stylex.props(paletteEditorContainerStyles.container)}>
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
      {mode === 'live' && !compareOpen && (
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
    </main>
  );
}
