import type { ComponentProps, Dispatch, SetStateAction } from 'react';
import type { GeneratorConfig, MotionLoopMode, PaletteSpec } from '../../generator/types.js';
import type { MotionClip } from '../motion/motion-model.js';
import type { ConfigState } from '../hooks/useConfigState.js';
import type { ConfigHandlers } from '../panels/config-types.js';
import type { TemplateManager } from '../TemplateManager.js';
import type { AppMode, MobileView } from '../workspace-types.js';

export type WorkspacePlaybackControls = {
  isPlaying: boolean;
  isRepeating: boolean;
  isSlideshow: boolean;
  onPlay: () => void;
  onRestart: () => void;
  onLoopModeChange: (mode: MotionLoopMode) => void;
  onReplay: () => void;
  onRepeat: () => void;
  onSelectPixelState: (stateId: string) => void;
  onSlideshow: () => void;
  onTransition: () => void;
};

export type WorkspaceConfigValue = {
  previewSvg: string;
  /** Resolved palette of the current scene (Pixel sequence thumbnails and grid). */
  palette: PaletteSpec;
  flatPreview: boolean;
  setFlatPreview: Dispatch<SetStateAction<boolean>>;
  canvasPreset: string;
  config: GeneratorConfig;
  configRef: ConfigState['configRef'];
  handlers: ConfigHandlers;
  onLoadTemplate: ComponentProps<typeof TemplateManager>['onLoad'];
  onRandomSeed: () => void;
  onRegenerate: () => void;
  setCanvasPreset: Dispatch<SetStateAction<string>>;
  setShowSeamGrid: Dispatch<SetStateAction<boolean>>;
  showSeamGrid: boolean;
};

export type WorkspacePlaybackValue = {
  /** Transport position as a fraction of `clip.durationMs`. */
  playhead: number;
  clip: MotionClip;
  onScrub: (playhead: number) => void;
  playback: WorkspacePlaybackControls;
  showSettledFrame: () => void;
  stopPlayback: () => void;
};

export type WorkspacePlaybackCommandsValue = Pick<WorkspacePlaybackValue, 'showSettledFrame' | 'stopPlayback'>;

export type WorkspaceExportsValue = {
  onOpenExport: () => void;
  /** Opens Export on the best available animated format (MP4, then WebM, then animated SVG). */
  onOpenAnimatedExport: () => void;
  hasAnimatedExport: boolean;
  onCopyCss: () => void;
  onCopySvg: () => void;
  onExportAnimatedSvg: () => void;
  onExportCss: () => void;
  onExportJson: (includeLogo?: boolean) => void;
  onImportProject: (file: File | undefined) => Promise<void>;
  onExportPdf: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportWebM: () => void;
  onExportWebP: () => void;
  onShare: () => void;
};

/** Shell chrome only — config / playback / exports live in targeted contexts. */
export type WorkspaceSidebarProps = {
  compareOpen: boolean;
  mobileView: MobileView;
  mode: AppMode;
  onCloseComparator: () => void;
  onOpenCatalog: () => void;
  onOpenComparator: () => void;
  onOpenGallery: () => void;
  onShowPreview: () => void;
  onStatusMessage?: (message: string) => void;
  setMode: Dispatch<SetStateAction<AppMode>>;
  setTheme: Dispatch<SetStateAction<'dark' | 'light'>>;
  theme: 'dark' | 'light';
};
