import { useCallback, useEffect, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { lightTheme } from '../../styles/theme.stylex';
import { subscribePersistStatus } from '../../utils/safe-storage.js';
import type { AppMode, MobileView } from '../workspace-types.js';

export type AppTheme = 'dark' | 'light';

export function useWorkspaceUiState() {
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [canvasPreset, setCanvasPreset] = useState('custom');
  const [compareOpen, setCompareOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>('preview');
  const [mode, setMode] = useState<AppMode>('live');
  const [showSeamGrid, setShowSeamGrid] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [theme, setTheme] = useState<AppTheme>(
    () => (localStorage.getItem('pattern-creator-theme') as AppTheme) ?? 'light',
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const lightThemeClassNames = stylex.props(lightTheme).className?.split(/\s+/u).filter(Boolean) ?? [];
    for (const className of lightThemeClassNames) {
      document.documentElement.classList.toggle(className, theme === 'light');
    }
    localStorage.setItem('pattern-creator-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(''), 3200);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => subscribePersistStatus(setStatusMessage), []);

  const closeCatalog = useCallback(() => setCatalogOpen(false), []);
  const closeComparator = useCallback(() => setCompareOpen(false), []);
  const closeGallery = useCallback(() => setGalleryOpen(false), []);
  const openCatalog = useCallback(() => setCatalogOpen(true), []);
  const openComparator = useCallback(() => {
    setCompareOpen(true);
    setMobileView('preview');
  }, []);
  const openGallery = useCallback(() => setGalleryOpen(true), []);
  const showPreview = useCallback(() => setMobileView('preview'), []);

  return {
    catalogOpen,
    canvasPreset,
    closeCatalog,
    closeComparator,
    closeGallery,
    compareOpen,
    galleryOpen,
    mobileView,
    mode,
    openCatalog,
    openComparator,
    openGallery,
    setMobileView,
    setCanvasPreset,
    setMode,
    setShowSeamGrid,
    setStatusMessage,
    showSeamGrid,
    setTheme,
    showPreview,
    statusMessage,
    theme,
  };
}
