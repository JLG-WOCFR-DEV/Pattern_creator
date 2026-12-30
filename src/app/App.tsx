import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type SetStateAction,
} from 'react';
import type { AnimationState } from '../renderers/svg/SvgRenderer.js';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { appStyles, buttonStyles } from '../styles/components.stylex';
import { lightTheme } from '../styles/theme.stylex';
import { workspaceStyles } from '../styles/workspace.stylex';
import { clearShareViewQuery, clearUrlHash, isShareViewMode } from '../templates/url-share.js';
import { DEFAULT_CONFIG } from './app-config.js';
import { preferredAnimatedFormat } from '../export/format-support.js';
import { StudioActions, type ExportFormat } from './StudioActions.js';
import { studioStyles } from '../styles/studio.stylex';
import { saveCreation } from './saved-creations.js';
import { flattenLook } from './look-flat.js';
import { useCreationPreview } from './hooks/useCreationPreview.js';
import { saveConfig, wasConfigRecovered } from '../templates/config-persistence.js';
import { useAppCommands } from './hooks/useAppCommands.js';
import { useAppShortcuts } from './hooks/useAppShortcuts.js';
import { useConfigHandlers } from './hooks/useConfigHandlers.js';
import { useConfigState } from './hooks/useConfigState.js';
import { useExportActions } from './hooks/useExportActions.js';
import { usePatternAnimation } from './hooks/usePatternAnimation.js';
import { useReducedMotion } from './hooks/useReducedMotion.js';
import { useWorkspaceUiState } from './hooks/useWorkspaceUiState.js';
import { ensureStarterTemplates } from './starter-templates.js';
import { WorkspaceCanvas } from './WorkspaceCanvas.js';
import { WorkspaceOverlays } from './WorkspaceOverlays.js';
import { WorkspaceSidebar } from './WorkspaceSidebar.js';
import {
  WorkspaceConfigProvider,
  WorkspaceExportsProvider,
  WorkspacePlaybackCommandsProvider,
  WorkspacePlaybackProvider,
} from './workspace-sidebar/workspace-contexts.js';
import type { WorkspaceSidebarProps } from './workspace-sidebar/types.js';
import { ComparisonExportProvider } from './ComparisonExportContext.js';
import { useWorkspaceBindings } from './hooks/useWorkspaceBindings.js';
import { COLLECTION_LABELS, subscribeExternalStorage } from './storage-sync.js';
import { resilienceStyles } from '../styles/resilience.stylex';

function App() {
  return (
    <ComparisonExportProvider>
      <WorkspaceApp />
    </ComparisonExportProvider>
  );
}

function WorkspaceApp() {
  const state = useConfigState(DEFAULT_CONFIG);
  const [shareView, setShareView] = useState(() => isShareViewMode() && state.fromSharedLink);
  const [shareError, setShareError] = useState('');
  useEffect(() => {
    ensureStarterTemplates(DEFAULT_CONFIG);
  }, []);
  const configEdit = useMemo(
    () => ({ begin: state.beginConfigEdit, cancel: state.cancelConfigEdit, complete: state.completeConfigEdit }),
    [state.beginConfigEdit, state.cancelConfigEdit, state.completeConfigEdit],
  );
  const {
    handlers: panelHandlers,
    setPatternsEnabled,
    togglePattern,
  } = useConfigHandlers(state.configRef, state.commitConfig, configEdit);
  const workspace = useWorkspaceUiState();
  const animation = usePatternAnimation(
    state.config,
    state.configRef,
    state.commitConfig,
    workspace.resolvedPerformanceMode,
  );
  const reducedMotion = useReducedMotion();
  const notify = workspace.setStatusMessage;
  const [flatPreview, setFlatPreview] = useState(false);
  const [exportOpen, setExportOpenState] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat | null>(null);
  const setExportOpen = useCallback((open: SetStateAction<boolean>) => {
    setExportOpenState((current) => {
      const next = typeof open === 'function' ? open(current) : open;
      if (!next) setExportFormat(null);
      return next;
    });
  }, []);
  const openAnimatedExport = useCallback(() => {
    setExportFormat(preferredAnimatedFormat());
    setExportOpenState(true);
  }, []);
  const previewConfig = useMemo(
    () => (flatPreview ? flattenLook(state.config) : state.config),
    [flatPreview, state.config],
  );
  const previewAtmosphereRef = useRef({
    visualDepth: previewConfig.visualDepth,
    backgroundMaterial: previewConfig.backgroundMaterial,
    maskOverlay: previewConfig.maskOverlay,
  });
  useLayoutEffect(() => {
    previewAtmosphereRef.current = {
      visualDepth: previewConfig.visualDepth,
      backgroundMaterial: previewConfig.backgroundMaterial,
      maskOverlay: previewConfig.maskOverlay,
    };
  }, [previewConfig.backgroundMaterial, previewConfig.maskOverlay, previewConfig.visualDepth]);
  const previewAnimState = useMemo<AnimationState>(
    () => ({
      ...animation.animState,
      visualDepth: previewConfig.visualDepth,
      backgroundMaterial: previewConfig.backgroundMaterial,
      maskOverlay: previewConfig.maskOverlay,
    }),
    [animation.animState, previewConfig.backgroundMaterial, previewConfig.maskOverlay, previewConfig.visualDepth],
  );
  const { subscribeFrame } = animation;
  const subscribePreviewFrame = useCallback(
    (listener: (animState: AnimationState) => void) =>
      subscribeFrame((nextState) => {
        listener({ ...nextState, ...previewAtmosphereRef.current });
      }),
    [subscribeFrame],
  );
  useEffect(() => {
    if (wasConfigRecovered()) notify('Your previous creation was recovered from the backup.');
  }, [notify]);
  useEffect(
    () =>
      subscribeExternalStorage((change) => {
        if (change.kind === 'collection')
          notify(`${COLLECTION_LABELS[change.collection]} changed in another tab. Lists here now show it.`);
      }),
    [notify],
  );
  const { activePalette, tileSize, previewRepeats, mountKey, seamlessPreviewSvg, gallerySvg, contextSvg } =
    useCreationPreview(state, previewConfig);
  const seamGrid = useMemo(
    () => ({
      enabled: workspace.showSeamGrid && state.config.seamless.enabled,
      repeats: previewRepeats,
      tileHeight: tileSize.height,
      tileWidth: tileSize.width,
    }),
    [previewRepeats, state.config.seamless.enabled, tileSize.height, tileSize.width, workspace.showSeamGrid],
  );
  const exports = useExportActions(
    state.config,
    state.configRef,
    state.scene,
    gallerySvg,
    workspace.setStatusMessage,
    state.commitConfig,
  );
  const commands = useAppCommands({
    closeComparator: workspace.closeComparator,
    commitConfig: state.commitConfig,
    config: state.config,
    configRef: state.configRef,
    handleTransition: animation.handleTransition,
    showSettledFrame: animation.showSettledFrame,
    setScene: state.setScene,
    setStatusMessage: workspace.setStatusMessage,
  });

  useAppShortcuts({
    enabled: !shareView,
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
    contextSvg,
    mobileView: workspace.mobileView,
    mode: workspace.mode,
    onChooseVariant: commands.chooseVariant,
    onConfigChange: state.commitConfig,
    editLifecycle: configEdit,
    transport:
      workspace.mode === 'motion'
        ? {
            clip: animation.clip,
            playhead: animation.playhead,
            isPlaying: animation.isPlaying,
            isRepeating: animation.isRepeating,
            reducedMotion,
            onPlay: animation.handlePlay,
            onRestart: animation.handleRestart,
            onRepeat: animation.handleRepeat,
            onScrub: animation.handleScrub,
            onStop: animation.stopPlayback,
            onSelectPixelState: (id: string) => {
              const current = state.configRef.current;
              if (current.pixelMotion.activeStateId !== id)
                state.commitConfig({ ...current, pixelMotion: { ...current.pixelMotion, activeStateId: id } });
              animation.handleSelectPixelState(id);
            },
            onExport: openAnimatedExport,
          }
        : undefined,
    onStartCellEditing: () => {
      if (state.configRef.current.pixelMotion.enabled)
        animation.handleSelectPixelState(state.configRef.current.pixelMotion.activeStateId);
      else animation.showSettledFrame();
    },
    onCloseComparator: workspace.closeComparator,
    onClosePaletteEditor: () => workspace.setMode('live'),
    onBackToCreate: () => workspace.setMode('live'),
    onPaletteChange: (palette) => {
      if (!palette) return;
      const current = state.configRef.current;
      state.commitConfig({
        ...current,
        paletteId: palette.id,
        resources: { ...current.resources, palette, icons: current.resources?.icons ?? [] },
      });
    },
    onCopySeed: commands.copySeed,
    onRedo: state.redo,
    onSelectPalette: commands.selectPalette,
    onStatusMessage: workspace.setStatusMessage,
    onUndo: state.undo,
    scene: state.scene,
    previewAnimState,
    isPlaying: animation.isPlaying,
    subscribePreviewFrame,
    performanceMode: workspace.performanceMode,
    resolvedPerformanceMode: workspace.resolvedPerformanceMode,
    onCyclePerformanceMode: workspace.cyclePerformanceMode,
    previewMountKey: mountKey,
    seamGrid,
    seamlessPreviewSvg,
  };
  const { workspaceConfig, workspacePlayback, workspacePlaybackCommands, workspaceExports } = useWorkspaceBindings({
    state,
    panelHandlers,
    animation,
    workspace,
    commands,
    exports,
    flatPreview,
    setFlatPreview,
    seamlessPreviewSvg,
    setExportOpen,
    openAnimatedExport,
  });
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
    setMode: (mode) => {
      workspace.setMode(mode);
      workspace.showPreview();
    },
    setTheme: workspace.setTheme,
    theme: workspace.theme,
  };

  const openInEditor = () => {
    const saved = saveConfig(state.configRef.current);
    if (!saved.ok) {
      setShareError(
        'Could not save this shared creation. Free browser storage or use a current app version, then try again. Your link is preserved.',
      );
      return;
    }
    clearUrlHash();
    clearShareViewQuery();
    setShareView(false);
  };

  return (
    <div {...stylex.props(studioStyles.shell, workspace.theme === 'light' && lightTheme)}>
      {!shareView && (
        <StudioActions
          config={state.config}
          actions={exports}
          onGenerate={() => {
            commands.randomSeed();
            workspace.showPreview();
          }}
          onOpenSaved={workspace.openGallery}
          exportOpen={exportOpen}
          exportFormat={exportFormat}
          setExportOpen={setExportOpen}
          theme={workspace.theme}
          onSave={async () => {
            try {
              const config = state.configRef.current;
              const saved = await saveCreation(`Creation ${config.seed}`, config);
              workspace.setStatusMessage(
                saved
                  ? 'Creation saved. Find it in Saved.'
                  : 'Could not save: browser storage is full. Download a project file to keep this creation.',
              );
            } catch {
              workspace.setStatusMessage('Could not save the creation. Try downloading a project file.');
            }
          }}
        />
      )}
      {state.externalDraft && !shareView && (
        <section
          role="alert"
          aria-label="Changed in another tab"
          {...stylex.props(resilienceStyles.banner, resilienceStyles.floatingBanner)}
        >
          <p {...stylex.props(resilienceStyles.bannerText)}>
            This creation was changed in another tab. Edits made here are not saved until you choose.
          </p>
          <Button {...stylex.props(buttonStyles.base, buttonStyles.primary)} onClick={state.loadExternalDraft}>
            Load the other tab's version
          </Button>
          <Button {...stylex.props(buttonStyles.base)} onClick={state.keepLocalDraft}>
            Keep this version
          </Button>
        </section>
      )}
      <div
        {...stylex.props(appStyles.app, !shareView && studioStyles.content, shareView && workspaceStyles.shareViewApp)}
      >
        <WorkspaceCanvas
          {...canvasProps}
          shareView={shareView}
          mobileView={shareView ? 'preview' : canvasProps.mobileView}
          compareOpen={shareView ? false : canvasProps.compareOpen}
        />
        {!shareView && (
          <WorkspaceConfigProvider value={workspaceConfig}>
            <WorkspacePlaybackCommandsProvider value={workspacePlaybackCommands}>
              <WorkspacePlaybackProvider value={workspacePlayback}>
                <WorkspaceExportsProvider value={workspaceExports}>
                  <WorkspaceSidebar {...sidebarProps} />
                </WorkspaceExportsProvider>
              </WorkspacePlaybackProvider>
            </WorkspacePlaybackCommandsProvider>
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
            onSetPatternsEnabled={setPatternsEnabled}
            onPatternsChanged={state.regenerateScene}
            setMobileView={workspace.setMobileView}
            statusMessage={workspace.statusMessage}
            svgOutput={gallerySvg}
          />
        )}
        {shareView && (
          <div {...stylex.props(workspaceStyles.shareViewBar)} role="region" aria-label="Shared preview">
            <span {...stylex.props(workspaceStyles.shareViewTitle)}>Shared pattern preview</span>
            {shareError && <p role="alert">{shareError}</p>}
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
