import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeneratorConfig } from '../../generator/types.js';
import { generateSceneWithPacks } from '../icon-pack-runtime.js';
import { renderVideoExport } from '../../renderers/animation/render-video.js';
import { isVideoExportCancelled, type VideoExportPhase } from '../../renderers/animation/video-export.js';

export type VideoExportStatus = {
  format: 'mp4' | 'webm';
  phase: VideoExportPhase;
  progress: number;
  status: 'running' | 'completed' | 'cancelled' | 'failed';
  error?: string;
};

export function useVideoExport(
  configRef: React.RefObject<GeneratorConfig>,
  download: (blob: Blob, filename: string) => void,
  notify: (message: string) => void,
) {
  const [videoExport, setVideoExport] = useState<VideoExportStatus | null>(null);
  const jobRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      jobRef.current?.abort();
    };
  }, []);
  const cancelVideoExport = useCallback(() => jobRef.current?.abort(), []);
  const startVideoExport = useCallback(
    async (format: 'mp4' | 'webm') => {
      if (jobRef.current) return;
      const controller = new AbortController();
      jobRef.current = controller;
      const { signal } = controller;
      const update = (patch: Partial<VideoExportStatus>) => {
        if (mountedRef.current && jobRef.current === controller)
          setVideoExport((current) => (current ? { ...current, ...patch } : current));
      };
      setVideoExport({ format, phase: 'preparing', progress: 0, status: 'running' });
      const options = {
        signal,
        onProgress: (progress: number) => update({ progress }),
        onPhase: (phase: VideoExportPhase) => update({ phase }),
      };
      try {
        const config = structuredClone(configRef.current);
        const { blob, filename } = await renderVideoExport(config, format, options, generateSceneWithPacks);
        download(blob, filename);
        update({ status: 'completed', progress: 1 });
        if (mountedRef.current) notify(`${format.toUpperCase()} exported.`);
      } catch (error) {
        if (signal.aborted || isVideoExportCancelled(error)) {
          update({ status: 'cancelled' });
          if (mountedRef.current) notify('Video export cancelled.');
        } else {
          const detail = error instanceof Error ? error.message : 'The encoder failed.';
          update({ status: 'failed', error: detail });
          if (mountedRef.current) notify(`${format.toUpperCase()} export failed: ${detail}`);
        }
      } finally {
        if (jobRef.current === controller) jobRef.current = null;
      }
    },
    [configRef, download, notify],
  );
  return { videoExport, startVideoExport, cancelVideoExport };
}
