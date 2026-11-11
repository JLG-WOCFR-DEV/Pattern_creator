import { useMemo, type Dispatch, type SetStateAction } from 'react';
import type { useConfigState } from './useConfigState.js';
import type { useConfigHandlers } from './useConfigHandlers.js';
import type { usePatternAnimation } from './usePatternAnimation.js';
import type { useWorkspaceUiState } from './useWorkspaceUiState.js';
import type { useAppCommands } from './useAppCommands.js';
import type { useExportActions } from './useExportActions.js';
import type {
  WorkspaceConfigValue,
  WorkspaceExportsValue,
  WorkspacePlaybackValue,
  WorkspacePlaybackCommandsValue,
} from '../workspace-sidebar/types.js';

type Bindings = {
  state: ReturnType<typeof useConfigState>;
  panelHandlers: ReturnType<typeof useConfigHandlers>['handlers'];
  animation: ReturnType<typeof usePatternAnimation>;
  workspace: ReturnType<typeof useWorkspaceUiState>;
  commands: ReturnType<typeof useAppCommands>;
  exports: ReturnType<typeof useExportActions>;
  flatPreview: boolean;
  setFlatPreview: Dispatch<SetStateAction<boolean>>;
  seamlessPreviewSvg: string;
  setExportOpen: Dispatch<SetStateAction<boolean>>;
  openAnimatedExport: () => void;
};
export function useWorkspaceBindings({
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
}: Bindings) {
  const workspaceConfig = useMemo<WorkspaceConfigValue>(
    () => ({
      flatPreview,
      setFlatPreview,
      previewSvg: seamlessPreviewSvg,
      palette: state.scene.palette,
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
      flatPreview,
      setFlatPreview,
      seamlessPreviewSvg,
      commands.loadTemplate,
      commands.randomSeed,
      commands.regenerate,
      panelHandlers,
      state.config,
      state.configRef,
      state.scene.palette,
      workspace.canvasPreset,
      workspace.setCanvasPreset,
      workspace.setShowSeamGrid,
      workspace.showSeamGrid,
    ],
  );
  const workspacePlayback = useMemo<WorkspacePlaybackValue>(
    () => ({
      playhead: animation.playhead,
      clip: animation.clip,
      onScrub: animation.handleScrub,
      playback: {
        isPlaying: animation.isPlaying,
        isRepeating: animation.isRepeating,
        isSlideshow: animation.isSlideshow,
        onLoopModeChange: animation.handleLoopModeChange,
        onPlay: animation.handlePlay,
        onReplay: animation.handleReplay,
        onRepeat: animation.handleRepeat,
        onRestart: animation.handleRestart,
        onSelectPixelState: animation.handleSelectPixelState,
        onSlideshow: animation.handleSlideshow,
        onTransition: animation.handleTransition,
      },
      showSettledFrame: animation.showSettledFrame,
      stopPlayback: animation.stopPlayback,
    }),
    [
      animation.playhead,
      animation.clip,
      animation.handleLoopModeChange,
      animation.handlePlay,
      animation.handleReplay,
      animation.handleRepeat,
      animation.handleRestart,
      animation.handleScrub,
      animation.handleSelectPixelState,
      animation.handleSlideshow,
      animation.handleTransition,
      animation.isPlaying,
      animation.isRepeating,
      animation.isSlideshow,
      animation.showSettledFrame,
      animation.stopPlayback,
    ],
  );
  const workspacePlaybackCommands = useMemo<WorkspacePlaybackCommandsValue>(
    () => ({ showSettledFrame: animation.showSettledFrame, stopPlayback: animation.stopPlayback }),
    [animation.showSettledFrame, animation.stopPlayback],
  );
  const workspaceExports = useMemo<WorkspaceExportsValue>(
    () => ({
      onOpenExport: () => setExportOpen(true),
      onOpenAnimatedExport: openAnimatedExport,
      hasAnimatedExport: exports.hasAnimatedExport,
      onCopyCss: exports.handleCopyCss,
      onCopySvg: exports.handleCopySvg,
      onExportAnimatedSvg: exports.handleExportAnimatedSvg,
      onExportCss: exports.handleExportCss,
      onExportJson: exports.handleExportJson,
      onImportProject: exports.handleImportProject,
      onExportPdf: exports.handleExportPdf,
      onExportPng: exports.handleExportPng,
      onExportSvg: exports.handleExportSvg,
      onExportWebM: exports.handleExportWebM,
      onExportWebP: exports.handleExportWebP,
      onShare: exports.handleShare,
    }),
    [
      setExportOpen,
      openAnimatedExport,
      exports.handleCopyCss,
      exports.handleCopySvg,
      exports.handleExportAnimatedSvg,
      exports.handleExportCss,
      exports.handleExportJson,
      exports.handleImportProject,
      exports.handleExportPdf,
      exports.handleExportPng,
      exports.handleExportSvg,
      exports.handleExportWebM,
      exports.handleExportWebP,
      exports.handleShare,
      exports.hasAnimatedExport,
    ],
  );
  return { workspaceConfig, workspacePlayback, workspacePlaybackCommands, workspaceExports };
}
