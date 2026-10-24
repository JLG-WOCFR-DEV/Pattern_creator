import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeneratorConfig } from '../../generator/types.js';
import { exportStudioRaster, type StudioRasterPhase } from '../../export/studio-raster.js';
import type { StudioRasterExportError, StudioRasterFormat } from '../../export/studio-raster-errors.js';

export type RasterExportStatus = {
  format: StudioRasterFormat;
  scale: number;
  phase: StudioRasterPhase;
  status: 'running' | 'completed' | 'cancelled' | 'failed';
  error?: StudioRasterExportError;
};

export function useRasterExport(configRef: React.RefObject<GeneratorConfig>, notify: (message: string) => void) {
  const [rasterExport, setRasterExport] = useState<RasterExportStatus | null>(null);
  const jobRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      jobRef.current?.abort();
    };
  }, []);
  const cancelRasterExport = useCallback(() => jobRef.current?.abort(), []);
  const startRasterExport = async (format: StudioRasterFormat, scale = 1) => {
    if (jobRef.current || !mountedRef.current) return;
    const controller = new AbortController();
    jobRef.current = controller;
    const update = (patch: Partial<RasterExportStatus>) => {
      if (mountedRef.current && jobRef.current === controller)
        setRasterExport((current) => (current ? { ...current, ...patch } : current));
    };
    setRasterExport({ format, scale, phase: 'preparing', status: 'running' });
    try {
      const result = await exportStudioRaster(configRef.current, {
        format,
        scale,
        signal: controller.signal,
        onPhase: (phase) => update({ phase }),
      });
      if (mountedRef.current && jobRef.current === controller) {
        update(result.status === 'failed' ? { status: 'failed', error: result.error } : { status: result.status });
        notify(
          result.status === 'completed'
            ? `${format === 'png' ? 'PNG' : 'WebP'} exported.`
            : result.status === 'cancelled'
              ? 'Image export cancelled.'
              : result.error.message,
        );
      }
    } finally {
      if (jobRef.current === controller) jobRef.current = null;
    }
  };
  return { rasterExport, startRasterExport, cancelRasterExport };
}
