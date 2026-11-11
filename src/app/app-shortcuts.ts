import type { AppMode } from './workspace-types.js';

const SHORTCUT_BLOCKING_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="slider"]',
].join(',');

interface ShortcutContextEvent {
  composedPath?: () => unknown[];
  defaultPrevented: boolean;
  isComposing: boolean;
  target: unknown;
}

interface ShortcutContextElement {
  closest: (selector: string) => unknown;
  isContentEditable?: boolean;
}

function isContextElement(value: unknown): value is ShortcutContextElement {
  return typeof value === 'object' && value !== null && 'closest' in value && typeof value.closest === 'function';
}

function isShortcutBlockingElement(value: unknown): boolean {
  return (
    isContextElement(value) && (value.isContentEditable === true || value.closest(SHORTCUT_BLOCKING_SELECTOR) !== null)
  );
}

export function isShortcutBlockedContext(event: ShortcutContextEvent, activeElement: unknown): boolean {
  if (event.defaultPrevented || event.isComposing) return true;
  if (isShortcutBlockingElement(event.target) || isShortcutBlockingElement(activeElement)) return true;
  return event.composedPath?.().some(isShortcutBlockingElement) ?? false;
}

export type AppShortcutAction =
  | 'close-catalog'
  | 'export-svg'
  | 'next-palette'
  | 'open-catalog'
  | 'open-gallery'
  | 'play'
  | 'random-seed'
  | 'redo'
  | 'regenerate'
  | 'set-asset-generator'
  | 'set-live'
  | 'set-motion'
  | 'set-palette-editor'
  | 'set-brand-kit'
  | 'undo';

interface ShortcutEventSnapshot {
  ctrlKey?: boolean;
  defaultPrevented?: boolean;
  interactiveTarget?: boolean;
  key: string;
  metaKey?: boolean;
  shiftKey?: boolean;
}

interface ShortcutWorkspaceState {
  catalogOpen?: boolean;
  galleryOpen?: boolean;
  mode: AppMode;
}

export function resolveAppShortcut(
  event: ShortcutEventSnapshot,
  { catalogOpen = false, galleryOpen = false, mode }: ShortcutWorkspaceState,
): AppShortcutAction | null {
  if (event.defaultPrevented || event.interactiveTarget) return null;

  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && key === 'z') return event.shiftKey ? 'redo' : 'undo';
  if ((event.ctrlKey || event.metaKey) && key === 'y') return 'redo';

  if (catalogOpen || galleryOpen || (mode !== 'live' && mode !== 'motion')) {
    return event.key === 'Escape' && catalogOpen ? 'close-catalog' : null;
  }

  switch (key) {
    case ' ':
      return 'play';
    case 'r':
      return 'random-seed';
    case 'g':
      return 'regenerate';
    case 'e':
      return 'export-svg';
    case 'c':
      return 'open-catalog';
    case 'v':
      return 'open-gallery';
    case 'p':
      return 'next-palette';
    case 'm':
      return 'set-motion';
    case '1':
      return 'set-live';
    case '2':
      return 'set-asset-generator';
    case '3':
      return 'set-palette-editor';
    case '4':
    case 'b':
      return 'set-brand-kit';
    default:
      return null;
  }
}
