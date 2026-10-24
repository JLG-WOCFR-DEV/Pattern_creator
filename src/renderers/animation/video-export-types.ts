export type VideoExportPhase = 'preparing' | 'rendering' | 'finalizing';
export type VideoExportOptions = {
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
  onPhase?: (phase: VideoExportPhase) => void;
};
