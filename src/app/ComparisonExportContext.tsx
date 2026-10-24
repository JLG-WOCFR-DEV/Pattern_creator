import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { exportVariantsAsPng, type BatchExportItem, type BatchExportResult } from './batch-export.js';

function batchMessage(result: BatchExportResult): string {
  if (result.status === 'cancelled') return `PNG batch cancelled. ${result.exported} files already exported.`;
  if (result.status === 'failed') return result.error.message;
  if (result.failures.length)
    return `Exported ${result.exported} PNG; failed: ${result.failures.map((failure) => failure.message).join(' ')}`;
  return `Exported ${result.exported} PNG variants.`;
}

function useBatchExportController() {
  const [items, setItems] = useState<readonly BatchExportItem[] | null>(null);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; failed: boolean } | null>(null);
  const jobRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      jobRef.current?.abort();
    };
  }, []);
  const cancel = useCallback(() => jobRef.current?.abort(), []);
  const start = async (selection: readonly BatchExportItem[], notify?: (message: string) => void) => {
    if (jobRef.current || !mountedRef.current || !selection.length) return;
    const controller = new AbortController();
    jobRef.current = controller;
    const update = (message: string, failed = false) => {
      if (mountedRef.current && jobRef.current === controller) setFeedback({ message, failed });
    };
    setExporting(true);
    update(`Exporting 0 of ${selection.length} PNG variants…`);
    try {
      const result = await exportVariantsAsPng(selection, {
        signal: controller.signal,
        onProgress: (completed, total) => update(`Exporting ${completed} of ${total} PNG variants…`),
      });
      if (mountedRef.current && jobRef.current === controller) {
        const message = batchMessage(result);
        update(message, result.status === 'failed' || result.failures.length > 0);
        if (!controller.signal.aborted) notify?.(message);
      }
    } finally {
      if (jobRef.current === controller) {
        jobRef.current = null;
        if (mountedRef.current) setExporting(false);
      }
    }
  };
  return { items, setItems, exporting, feedback, start, cancel };
}

const ComparisonExportContext = createContext<ReturnType<typeof useBatchExportController> | null>(null);

export function ComparisonExportProvider({ children }: { children: ReactNode }) {
  const value = useBatchExportController();
  return <ComparisonExportContext.Provider value={value}>{children}</ComparisonExportContext.Provider>;
}

export function useComparisonExport() {
  const value = useContext(ComparisonExportContext);
  if (!value) throw new Error('useComparisonExport requires ComparisonExportProvider');
  return value;
}
