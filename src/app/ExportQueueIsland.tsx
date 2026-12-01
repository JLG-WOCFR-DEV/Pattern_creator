import { useEffect, useRef } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { ExportQueueHandle } from '../export-queue/mount.js';

const FLAG_KEY = 'pattern-creator:export-queue';

/** Pilot flag: `?exportQueue` in the URL, or `localStorage[FLAG_KEY] = '1'`. */
export function exportQueueEnabled(): boolean {
  try {
    if (new URLSearchParams(window.location.search).has('exportQueue')) return true;
    return window.localStorage.getItem(FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

const styles = stylex.create({
  host: {
    position: 'fixed',
    right: 16,
    bottom: 16,
    zIndex: 30,
    width: 'min(340px, calc(100vw - 32px))',
    maxHeight: '50vh',
    overflowY: 'auto',
  },
});

type Props = {
  onReady: (handle: ExportQueueHandle | null) => void;
  onSettled: (message: string) => void;
};

/**
 * React owns only the host element. The Effect UI island (and Effect itself) is
 * loaded lazily, so the main bundle does not grow while the pilot flag is off.
 */
export function ExportQueueIsland({ onReady, onSettled }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onReady, onSettled });
  useEffect(() => {
    callbacks.current = { onReady, onSettled };
  });
  useEffect(() => {
    let cancelled = false;
    let handle: ExportQueueHandle | null = null;
    void import('../export-queue/mount.js').then(({ mountExportQueue }) => {
      if (cancelled || !hostRef.current) return;
      handle = mountExportQueue(hostRef.current, {
        onSettled: (event) => callbacks.current.onSettled(event.message),
      });
      callbacks.current.onReady(handle);
    });
    return () => {
      cancelled = true;
      callbacks.current.onReady(null);
      void handle?.dispose();
    };
  }, []);
  return <div ref={hostRef} data-testid="export-queue-host" {...stylex.props(styles.host)} />;
}
