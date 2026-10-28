import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeneratorConfig } from '../../generator/types.js';
import { generateSceneWithPacks } from '../icon-pack-runtime.js';
import { renderAnimationFrames } from '../../renderers/animation/animated-svg.js';
import { recordAnimationWebM } from '../../renderers/animation/webm.js';
import { hasPixelSequence } from '../../renderers/motion/pixel-sequence.js';
import {
  abortable,
  isVideoExportCancelled,
  throwIfAborted,
  type VideoExportPhase,
} from '../../renderers/animation/video-export.js';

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
        const scene = await abortable(generateSceneWithPacks(config), signal);
        let blob: Blob;
        if (format === 'mp4') {
          const engine = await abortable(import('../../renderers/animation/mp4.js'), signal);
          throwIfAborted(signal);
          blob = hasPixelSequence(config.pixelMotion)
            ? await engine.renderPixelMotionMp4(scene, config, options)
            : await engine.renderAnimationMp4(scene, config, options);
        } else {
          throwIfAborted(signal);
          const animation = renderAnimationFrames(scene, config, { framesPerSecond: 24, maxFrames: 121 });
          blob = await recordAnimationWebM(animation, options);
        }
        throwIfAborted(signal);
        download(
          blob,
          `pattern-${config.seed}-${format === 'mp4' && hasPixelSequence(config.pixelMotion) ? 'pixel-motion' : 'animated'}.${format}`,
        );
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
