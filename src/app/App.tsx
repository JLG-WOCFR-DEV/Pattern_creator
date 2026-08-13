import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { injectBrandLogoMark } from '../brand-kit/logo-placement.js';
import { getBrandPreviewLogo, subscribeBrandPreviewLogo, type BrandPreviewMark } from '../brand-kit/preview-logo.js';
import { renderSeamlessPreviewSvg } from '../renderers/svg/seamless.js';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { getCanvasSize } from '../generator/grid.js';
import type { PaletteSpec } from '../generator/types.js';
import { getAllPalettes, getPaletteById } from '../palettes/palette-manager.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { iconPacksReadyForConfig } from './icon-pack-runtime.js';
import { previewMountKey, sceneBlockSignature } from '../renderers/svg/preview-mount.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { appStyles, buttonStyles } from '../styles/components.stylex';
import { lightTheme } from '../styles/theme.stylex';
import { workspaceStyles } from '../styles/workspace.stylex';
import { clearShareViewQuery, isShareViewMode } from '../templates/url-share.js';
import { DEFAULT_CONFIG } from './app-config.js';
import { useAppCommands } from './hooks/useAppCommands.js';
import { useAppShortcuts } from './hooks/useAppShortcuts.js';
import { useConfigHandlers } from './hooks/useConfigHandlers.js';
import { useConfigState } from './hooks/useConfigState.js';
import { useExportActions } from './hooks/useExportActions.js';
import { usePatternAnimation } from './hooks/usePatternAnimation.js';
import { useWorkspaceUiState } from './hooks/useWorkspaceUiState.js';
import { ensureStarterTemplates } from './starter-templates.js';
import { WorkspaceCanvas } from './WorkspaceCanvas.js';
import { WorkspaceOverlays } from './WorkspaceOverlays.js';
import { WorkspaceSidebar } from './WorkspaceSidebar.js';
import {
  WorkspaceConfigProvider,
  WorkspaceExportsProvider,
  WorkspacePlaybackProvider,
} from './workspace-sidebar/workspace-contexts.js';
import type {
  WorkspaceConfigValue,
  WorkspaceExportsValue,
  WorkspacePlaybackValue,
  WorkspaceSidebarProps,
} from './workspace-sidebar/types.js';

function App() {
  const state = useConfigState(DEFAULT_CONFIG);
  const [shareView, setShareView] = useState(() => isShareViewMode());
  useEffect(() => {
    ensureStarterTemplates(DEFAULT_CONFIG);
  }, []);
  const configEdit = useMemo(
    () => ({ begin: state.beginConfigEdit, cancel: state.cancelConfigEdit, complete: state.completeConfigEdit }),
    [state.beginConfigEdit, state.cancelConfigEdit, state.completeConfigEdit],
  );
  const { handlers: panelHandlers, togglePattern } = useConfigHandlers(state.configRef, state.commitConfig, configEdit);
  const animation = usePatternAnimation(state.config, state.configRef, state.commitConfig);
  const workspace = useWorkspaceUiState();
  const palettes = getAllPalettes();
  const activePalette = useMemo(
    () => getPaletteById(state.config.paletteId) ?? (palettes[0] as PaletteSpec),
    [palettes, state.config.paletteId],
  );
  const [previewLogo, setPreviewLogo] = useState<BrandPreviewMark | null>(() => getBrandPreviewLogo());
  useEffect(() => subscribeBrandPreviewLogo(setPreviewLogo), []);
  const tileSize = getCanvasSize(state.scene.grid);
  const previewRepeats = state.config.seamless.enabled && state.config.seamless.preview ? 3 : 1;
  const mountKey = previewMountKey({
    sceneId: state.scene.id,
    seed: state.scene.seed,
    blocks: sceneBlockSignature(state.scene),
    canvas: `${tileSize.width}x${tileSize.height}:${state.scene.grid.cols}x${state.scene.grid.rows}:${state.scene.grid.cellSize}`,
    seamless: `${state.config.seamless.enabled}:${state.config.seamless.mode}:${state.config.seamless.preview}`,
    paletteId: state.scene.palette.id,
    phosphorWeight: state.config.phosphorWeight,
    iconMode: state.config.iconMode,
    atmosphere: JSON.stringify({
      visualDepth: state.config.visualDepth,
      backgroundMaterial: state.config.backgroundMaterial,
      maskOverlay: state.config.maskOverlay,
    }),
    logo: previewLogo ? `${previewLogo.logo.name}:${previewLogo.corner}:${previewLogo.logo.svg.length}` : '',
    packsReady: iconPacksReadyForConfig(state.config) ? '1' : '0',
  });
  const remountSvgRef = useRef({ key: '', svg: '' });
  if (remountSvgRef.current.key !== mountKey) {
    remountSvgRef.current = {
      key: mountKey,
      svg: renderSceneToSvg(state.scene, animation.animState, {
        seamless: state.config.seamless.enabled,
        seamlessMode: state.config.seamless.mode ?? 'gutter',
        previewDom: true,
      }),
    };
  }
  const previewTileSvg = remountSvgRef.current.svg;
  const seamlessPreviewSvg = useMemo(() => {
    const wrapped =
      previewRepeats === 3 ? renderSeamlessPreviewSvg(previewTileSvg, tileSize.width, tileSize.height) : previewTileSvg;
    if (!previewLogo) return wrapped;
    return injectBrandLogoMark(wrapped, previewLogo.logo, { corner: previewLogo.corner });
  }, [previewLogo, previewRepeats, previewTileSvg, tileSize.height, tileSize.width]);
  const gallerySvg = useMemo(() => renderSettledExportSvg(state.scene, state.config), [state.config, state.scene]);
  const exports = useExportActions(state.config, state.configRef, state.scene, gallerySvg, workspace.setStatusMessage);
  const commands = useAppCommands({
    closeComparator: workspace.closeComparator,
    commitConfig: state.commitConfig,
    config: state.config,
    configRef: state.configRef,
    handleTransition: animation.handleTransition,
    setAnimationProgress: animation.setAnimationProgress,
    setScene: state.setScene,
    setStatusMessage: workspace.setStatusMessage,
  });

  useAppShortcuts({
    catalogOpen: workspace.catalogOpen,
    galleryOpen: workspace.galleryOpen,
    handlers: {
      closeCatalog: workspace.closeCatalog,
      exportSvg: exports.handleExportSvg,
      nextPalette: commands.nextPalette,
      openCatalog: workspace.openCatalog,
      openGallery: workspace.openGallery,
      play: animation.handlePlay,
      randomSeed: commands.randomSeed,
      redo: state.redo,
      regenerate: commands.regenerate,
      setMode: workspace.setMode,
      undo: state.undo,
    },
    mode: workspace.mode,
  });

  const canvasProps: ComponentProps<typeof WorkspaceCanvas> = {
    activePaletteId: activePalette.id,
    canRedo: state.canRedo,
    canUndo: state.canUndo,
    compareOpen: workspace.compareOpen,
    config: state.config,
    mobileView: workspace.mobileView,
    mode: workspace.mode,
    onChooseVariant: commands.chooseVariant,
    onCloseComparator: workspace.closeComparator,
    onClosePaletteEditor: () => workspace.setMode('live'),
    onCopySeed: commands.copySeed,
    onRedo: state.redo,
    onSelectPalette: commands.selectPalette,
    onStatusMessage: workspace.setStatusMessage,
    onUndo: state.undo,
    scene: state.scene,
    previewAnimState: animation.animState,
    previewMountKey: mountKey,
    seamGrid: {
      enabled: workspace.showSeamGrid && state.config.seamless.enabled,
      repeats: previewRepeats,
      tileHeight: tileSize.height,
      tileWidth: tileSize.width,
    },
    seamlessPreviewSvg,
  };
  const workspaceConfig = useMemo<WorkspaceConfigValue>(
    () => ({
      canvasPreset: workspace.canvasPreset,
      config: state.config,
      configRef: state.configRef,
      handlers: panelHandlers,
      onLoadTemplate: commands.loadTemplate,
      onRandomSeed: commands.randomSeed,
      onRegenerate: commands.regenerate,
      setCanvasPreset: workspace.setCanvasPreset,
      setShowSeamGrid: workspace.setShowSeamGrid,
      showSeamGrid: workspace.showSeamGrid,
    }),
    [
      commands.loadTemplate,
      commands.randomSeed,
      commands.regenerate,
      panelHandlers,
      state.config,
      state.configRef,
      workspace.canvasPreset,
      workspace.setCanvasPreset,
      workspace.setShowSeamGrid,
      workspace.showSeamGrid,
    ],
  );
  const workspacePlayback = useMemo<WorkspacePlaybackValue>(
    () => ({
      animationProgress: animation.animationProgress,
      onScrubProgress: animation.handleScrub,
      playback: {
        isPlaying: animation.isPlaying,
        isRepeating: animation.isRepeating,
        isSlideshow: animation.isSlideshow,
        onLoopModeChange: animation.handleLoopModeChange,
        onPlay: animation.handlePlay,
        onReplay: animation.handleReplay,
        onRepeat: animation.handleRepeat,
        onSlideshow: animation.handleSlideshow,
        onTransition: animation.handleTransition,
      },
      setAnimationProgress: animation.setAnimationProgress,
      setIsPlaying: animation.setIsPlaying,
      stopPlayback: animation.stopPlayback,
    }),
    [
      animation.animationProgress,
      animation.handleLoopModeChange,
      animation.handlePlay,
      animation.handleReplay,
      animation.handleRepeat,
      animation.handleScrub,
      animation.handleSlideshow,
      animation.handleTransition,
      animation.isPlaying,
      animation.isRepeating,
      animation.isSlideshow,
      animation.setAnimationProgress,
      animation.setIsPlaying,
      animation.stopPlayback,
    ],
  );
  const workspaceExports = useMemo<WorkspaceExportsValue>(
    () => ({
      hasAnimatedExport: exports.hasAnimatedExport,
      onCopyCss: exports.handleCopyCss,
      onCopySvg: exports.handleCopySvg,
      onExportAnimatedSvg: exports.handleExportAnimatedSvg,
      onExportCss: exports.handleExportCss,
      onExportJson: exports.handleExportJson,
      onExportPdf: exports.handleExportPdf,
      onExportPng: exports.handleExportPng,
      onExportSvg: exports.handleExportSvg,
      onExportWebM: exports.handleExportWebM,
      onExportWebP: exports.handleExportWebP,
      onShare: exports.handleShare,
    }),
    [
      exports.handleCopyCss,
      exports.handleCopySvg,
      exports.handleExportAnimatedSvg,
      exports.handleExportCss,
      exports.handleExportJson,
      exports.handleExportPdf,
      exports.handleExportPng,
      exports.handleExportSvg,
      exports.handleExportWebM,
      exports.handleExportWebP,
      exports.handleShare,
      exports.hasAnimatedExport,
    ],
  );
  const sidebarProps: WorkspaceSidebarProps = {
    compareOpen: workspace.compareOpen,
    mobileView: workspace.mobileView,
    mode: workspace.mode,
    onCloseComparator: workspace.closeComparator,
    onOpenCatalog: workspace.openCatalog,
    onOpenComparator: workspace.openComparator,
    onOpenGallery: workspace.openGallery,
    onShowPreview: workspace.showPreview,
    onStatusMessage: workspace.setStatusMessage,
    setMode: workspace.setMode,
    setTheme: workspace.setTheme,
    theme: workspace.theme,
  };

  const openInEditor = () => {
    clearShareViewQuery();
    setShareView(false);
  };

  return (
    <div {...stylex.props(workspace.theme === 'light' && lightTheme)}>
      <div {...stylex.props(appStyles.app, shareView && workspaceStyles.shareViewApp)}>
        <WorkspaceCanvas
          {...canvasProps}
          mobileView={shareView ? 'preview' : canvasProps.mobileView}
          compareOpen={shareView ? false : canvasProps.compareOpen}
        />
        {!shareView && (
          <WorkspaceConfigProvider value={workspaceConfig}>
            <WorkspacePlaybackProvider value={workspacePlayback}>
              <WorkspaceExportsProvider value={workspaceExports}>
                <WorkspaceSidebar {...sidebarProps} />
              </WorkspaceExportsProvider>
            </WorkspacePlaybackProvider>
          </WorkspaceConfigProvider>
        )}
        {!shareView && (
          <WorkspaceOverlays
            catalogOpen={workspace.catalogOpen}
            config={state.config}
            galleryOpen={workspace.galleryOpen}
            mobileView={workspace.mobileView}
            onCloseCatalog={workspace.closeCatalog}
            onCloseGallery={workspace.closeGallery}
            onLoadSnapshot={commands.loadSnapshot}
            onTogglePattern={togglePattern}
            setMobileView={workspace.setMobileView}
            statusMessage={workspace.statusMessage}
            svgOutput={gallerySvg}
          />
        )}
        {shareView && (
          <div {...stylex.props(workspaceStyles.shareViewBar)} role="region" aria-label="Shared preview">
            <span {...stylex.props(workspaceStyles.shareViewTitle)}>Shared pattern preview</span>
            <Button {...stylex.props(buttonStyles.base, buttonStyles.primary)} onClick={openInEditor}>
              Open in editor
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
