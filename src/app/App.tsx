import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { injectBrandLogoMark } from '../brand-kit/logo-placement.js';
import { getBrandPreviewLogo, subscribeBrandPreviewLogo } from '../brand-kit/preview-logo.js';
import type { BrandLogo } from '../brand-kit/types.js';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { getCanvasSize } from '../generator/grid.js';
import type { PaletteSpec } from '../generator/types.js';
import { getAllPalettes, getPaletteById } from '../palettes/palette-manager.js';
import { renderSeamlessPreviewSvg } from '../renderers/svg/seamless.js';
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
  const [previewLogo, setPreviewLogo] = useState<BrandLogo | null>(() => getBrandPreviewLogo());
  useEffect(() => subscribeBrandPreviewLogo(setPreviewLogo), []);
  const svgOutput = useMemo(
    () =>
      renderSceneToSvg(state.scene, animation.animState, {
        seamless: state.config.seamless.enabled,
        seamlessMode: state.config.seamless.mode ?? 'gutter',
      }),
    [animation.animState, state.config.seamless.enabled, state.config.seamless.mode, state.scene],
  );
  const seamlessPreviewSvg = useMemo(() => {
    const base =
      state.config.seamless.enabled && state.config.seamless.preview
        ? renderSeamlessPreviewSvg(
            svgOutput,
            getCanvasSize(state.scene.grid).width,
            getCanvasSize(state.scene.grid).height,
          )
        : svgOutput;
    if (!previewLogo) return base;
    return injectBrandLogoMark(base, previewLogo);
  }, [previewLogo, state.config.seamless.enabled, state.config.seamless.preview, state.scene.grid, svgOutput]);
  const exports = useExportActions(state.config, state.configRef, state.scene, svgOutput, workspace.setStatusMessage);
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
    seamlessPreviewSvg,
  };
  const sidebarProps: ComponentProps<typeof WorkspaceSidebar> = {
    animationProgress: animation.animationProgress,
    canvasPreset: workspace.canvasPreset,
    config: state.config,
    configRef: state.configRef,
    handlers: panelHandlers,
    hasAnimatedExport: exports.hasAnimatedExport,
    mobileView: workspace.mobileView,
    mode: workspace.mode,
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
    onLoadTemplate: commands.loadTemplate,
    compareOpen: workspace.compareOpen,
    onCloseComparator: workspace.closeComparator,
    onOpenCatalog: workspace.openCatalog,
    onOpenComparator: workspace.openComparator,
    onOpenGallery: workspace.openGallery,
    onStatusMessage: workspace.setStatusMessage,
    onRandomSeed: commands.randomSeed,
    onRegenerate: commands.regenerate,
    onShare: exports.handleShare,
    onShowPreview: workspace.showPreview,
    palettes,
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
    onScrubProgress: animation.handleScrub,
    setAnimationProgress: animation.setAnimationProgress,
    setCanvasPreset: workspace.setCanvasPreset,
    setIsPlaying: animation.setIsPlaying,
    setMode: workspace.setMode,
    setTheme: workspace.setTheme,
    stopPlayback: animation.stopPlayback,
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
        {!shareView && <WorkspaceSidebar {...sidebarProps} />}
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
            svgOutput={svgOutput}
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
