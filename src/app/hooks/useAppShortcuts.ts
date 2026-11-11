import { useEffect, useEffectEvent } from 'react';
import { isShortcutBlockedContext, resolveAppShortcut, type AppShortcutAction } from '../app-shortcuts.js';
import type { AppMode } from '../workspace-types.js';

interface AppShortcutHandlers {
  closeCatalog: () => void;
  exportSvg: () => void;
  nextPalette: () => void;
  openCatalog: () => void;
  openGallery: () => void;
  play: () => void;
  randomSeed: () => void;
  redo: () => void;
  regenerate: () => void;
  setMode: (mode: AppMode) => void;
  undo: () => void;
}

interface AppShortcutsOptions {
  enabled?: boolean;
  catalogOpen: boolean;
  galleryOpen: boolean;
  handlers: AppShortcutHandlers;
  mode: AppMode;
}

function runShortcut(action: AppShortcutAction, handlers: AppShortcutHandlers): void {
  switch (action) {
    case 'close-catalog':
      handlers.closeCatalog();
      break;
    case 'export-svg':
      handlers.exportSvg();
      break;
    case 'next-palette':
      handlers.nextPalette();
      break;
    case 'open-catalog':
      handlers.openCatalog();
      break;
    case 'open-gallery':
      handlers.openGallery();
      break;
    case 'play':
      handlers.play();
      break;
    case 'random-seed':
      handlers.randomSeed();
      break;
    case 'redo':
      handlers.redo();
      break;
    case 'regenerate':
      handlers.regenerate();
      break;
    case 'set-asset-generator':
      handlers.setMode('asset-generator');
      break;
    case 'set-live':
      handlers.setMode('live');
      break;
    case 'set-motion':
      handlers.setMode('motion');
      break;
    case 'set-palette-editor':
      handlers.setMode('palette-editor');
      break;
    case 'set-brand-kit':
      handlers.setMode('brand-kit');
      break;
    case 'undo':
      handlers.undo();
      break;
  }
}

export function useAppShortcuts({
  catalogOpen,
  galleryOpen,
  handlers,
  mode,
  enabled = true,
}: AppShortcutsOptions): void {
  const onKeyEvent = useEffectEvent((event: KeyboardEvent) => {
    if (!enabled || isShortcutBlockedContext(event, document.activeElement)) return;
    const action = resolveAppShortcut(
      {
        ctrlKey: event.ctrlKey,
        key: event.key,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
      },
      { catalogOpen, galleryOpen, mode },
    );
    if (!action) return;
    if (action === 'play' || action === 'redo' || action === 'undo') event.preventDefault();
    runShortcut(action, handlers);
  });

  useEffect(() => {
    window.addEventListener('keydown', onKeyEvent);
    return () => window.removeEventListener('keydown', onKeyEvent);
  }, []);
}
