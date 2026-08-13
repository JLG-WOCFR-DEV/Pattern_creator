import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { WorkspaceConfigValue, WorkspaceExportsValue, WorkspacePlaybackValue } from './types.js';

const WorkspaceConfigContext = createContext<WorkspaceConfigValue | null>(null);
const WorkspacePlaybackContext = createContext<WorkspacePlaybackValue | null>(null);
const WorkspaceExportsContext = createContext<WorkspaceExportsValue | null>(null);

export function WorkspaceConfigProvider({ children, value }: { children: ReactNode; value: WorkspaceConfigValue }) {
  const memo = useMemo(
    () => value,
    [
      value.canvasPreset,
      value.config,
      value.configRef,
      value.handlers,
      value.onLoadTemplate,
      value.onRandomSeed,
      value.onRegenerate,
      value.setCanvasPreset,
      value.setShowSeamGrid,
      value.showSeamGrid,
    ],
  );
  return <WorkspaceConfigContext.Provider value={memo}>{children}</WorkspaceConfigContext.Provider>;
}

export function WorkspacePlaybackProvider({ children, value }: { children: ReactNode; value: WorkspacePlaybackValue }) {
  const memo = useMemo(
    () => value,
    [
      value.animationProgress,
      value.onScrubProgress,
      value.playback,
      value.setAnimationProgress,
      value.setIsPlaying,
      value.stopPlayback,
    ],
  );
  return <WorkspacePlaybackContext.Provider value={memo}>{children}</WorkspacePlaybackContext.Provider>;
}

export function WorkspaceExportsProvider({ children, value }: { children: ReactNode; value: WorkspaceExportsValue }) {
  const memo = useMemo(
    () => value,
    [
      value.hasAnimatedExport,
      value.onCopyCss,
      value.onCopySvg,
      value.onExportAnimatedSvg,
      value.onExportCss,
      value.onExportJson,
      value.onExportPdf,
      value.onExportPng,
      value.onExportSvg,
      value.onExportWebM,
      value.onExportWebP,
      value.onShare,
    ],
  );
  return <WorkspaceExportsContext.Provider value={memo}>{children}</WorkspaceExportsContext.Provider>;
}

export function useWorkspaceConfig(): WorkspaceConfigValue {
  const value = useContext(WorkspaceConfigContext);
  if (!value) throw new Error('useWorkspaceConfig requires WorkspaceConfigProvider');
  return value;
}

export function useWorkspacePlayback(): WorkspacePlaybackValue {
  const value = useContext(WorkspacePlaybackContext);
  if (!value) throw new Error('useWorkspacePlayback requires WorkspacePlaybackProvider');
  return value;
}

export function useWorkspaceExports(): WorkspaceExportsValue {
  const value = useContext(WorkspaceExportsContext);
  if (!value) throw new Error('useWorkspaceExports requires WorkspaceExportsProvider');
  return value;
}
