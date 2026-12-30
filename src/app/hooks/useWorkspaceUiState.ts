import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import * as stylex from '@stylexjs/stylex';
import { lightTheme } from '../../styles/theme.stylex';
import {
  reportPersistFailure,
  safeStorageGet,
  safeStorageSet,
  subscribePersistStatus,
} from '../../utils/safe-storage.js';
import {
  loadPerformanceMode,
  nextPerformanceMode,
  readPerformanceEnvironment,
  resolvePerformanceMode,
  savePerformanceMode,
  type PerformanceMode,
} from '../performance-mode.js';
import type { AppMode, MobileView } from '../workspace-types.js';

export type AppTheme = 'dark' | 'light';

const COARSE_POINTER_QUERY = '(pointer: coarse)';

function subscribeCoarsePointer(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(COARSE_POINTER_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getCoarsePointerSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(COARSE_POINTER_QUERY).matches;
}

export function useWorkspaceUiState() {
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [canvasPreset, setCanvasPreset] = useState('custom');
  const [compareOpen, setCompareOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>('preview');
  const [mode, setMode] = useState<AppMode>('live');
  const [showSeamGrid, setShowSeamGrid] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [theme, setTheme] = useState<AppTheme>(() => (safeStorageGet('pattern-creator-theme') as AppTheme) ?? 'light');
  const [performanceMode, setPerformanceMode] = useState<PerformanceMode>(() => loadPerformanceMode());
  const coarsePointer = useSyncExternalStore(subscribeCoarsePointer, getCoarsePointerSnapshot, () => false);
  const resolvedPerformanceMode = useMemo(
    () => resolvePerformanceMode(performanceMode, { ...readPerformanceEnvironment(), coarsePointer }),
    [coarsePointer, performanceMode],
  );
  const restoreComparatorFocusRef = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const lightThemeClassNames = stylex.props(lightTheme).className?.split(/\s+/u).filter(Boolean) ?? [];
    for (const className of lightThemeClassNames) {
      document.documentElement.classList.toggle(className, theme === 'light');
    }
    reportPersistFailure(safeStorageSet('pattern-creator-theme', theme));
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.performanceMode = resolvedPerformanceMode;
    savePerformanceMode(performanceMode);
  }, [performanceMode, resolvedPerformanceMode]);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(''), 3200);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => subscribePersistStatus(setStatusMessage), []);

  useEffect(() => {
    if (compareOpen || !restoreComparatorFocusRef.current) return;
    restoreComparatorFocusRef.current = false;
    const frame = window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('#compare-variants-trigger')?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [compareOpen]);

  const closeCatalog = useCallback(() => setCatalogOpen(false), []);
  const closeComparator = useCallback(() => {
    restoreComparatorFocusRef.current = true;
    setCompareOpen(false);
  }, []);
  const closeGallery = useCallback(() => setGalleryOpen(false), []);
  const openCatalog = useCallback(() => setCatalogOpen(true), []);
  const openComparator = useCallback(() => {
    setCompareOpen(true);
    setMobileView('preview');
  }, []);
  const openGallery = useCallback(() => setGalleryOpen(true), []);
  const showPreview = useCallback(() => setMobileView('preview'), []);
  const cyclePerformanceMode = useCallback(() => {
    setPerformanceMode((current) => nextPerformanceMode(current));
  }, []);

  return {
    catalogOpen,
    canvasPreset,
    closeCatalog,
    closeComparator,
    closeGallery,
    compareOpen,
    cyclePerformanceMode,
    galleryOpen,
    mobileView,
    mode,
    openCatalog,
    openComparator,
    openGallery,
    performanceMode,
    resolvedPerformanceMode,
    setMobileView,
    setCanvasPreset,
    setMode,
    setPerformanceMode,
    setShowSeamGrid,
    setStatusMessage,
    showSeamGrid,
    setTheme,
    showPreview,
    statusMessage,
    theme,
  };
}
