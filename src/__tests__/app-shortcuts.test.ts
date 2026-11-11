import { describe, expect, it } from 'vitest';
import { isShortcutBlockedContext, resolveAppShortcut } from '../app/app-shortcuts.js';

describe('app shortcuts', () => {
  it('keeps undo and redo available outside the live workspace', () => {
    expect(resolveAppShortcut({ key: 'z', metaKey: true }, { mode: 'palette-editor' })).toBe('undo');
    expect(resolveAppShortcut({ key: 'z', ctrlKey: true, shiftKey: true }, { mode: 'asset-generator' })).toBe('redo');
    expect(resolveAppShortcut({ key: 'y', ctrlKey: true }, { mode: 'palette-editor' })).toBe('redo');
  });

  it('blocks every shortcut from interactive targets or prevented events', () => {
    expect(resolveAppShortcut({ key: 'z', metaKey: true, interactiveTarget: true }, { mode: 'live' })).toBeNull();
    expect(resolveAppShortcut({ key: ' ', defaultPrevented: true }, { mode: 'live' })).toBeNull();
  });

  it('blocks a descendant of a contenteditable ancestor', () => {
    const editableAncestor = { closest: () => editableAncestor };
    const descendant = { closest: () => editableAncestor };
    const event = {
      composedPath: () => [descendant, editableAncestor],
      defaultPrevented: false,
      isComposing: false,
      target: descendant,
    };

    expect(isShortcutBlockedContext(event, null)).toBe(true);
  });

  it('blocks an interactive element found only in the composed path', () => {
    const ordinaryTarget = { closest: () => null };
    const portalledInput = { closest: () => portalledInput };
    const event = {
      composedPath: () => [ordinaryTarget, portalledInput],
      defaultPrevented: false,
      isComposing: false,
      target: ordinaryTarget,
    };

    expect(isShortcutBlockedContext(event, null)).toBe(true);
  });

  it('blocks IME composition and an interactive active element', () => {
    const input = { closest: () => input };
    const event = {
      composedPath: () => [],
      defaultPrevented: false,
      isComposing: false,
      target: null,
    };

    expect(isShortcutBlockedContext({ ...event, isComposing: true }, null)).toBe(true);
    expect(isShortcutBlockedContext(event, input)).toBe(true);
  });

  it('limits workspace commands to the unobstructed live workspace', () => {
    expect(resolveAppShortcut({ key: ' ' }, { mode: 'live' })).toBe('play');
    expect(resolveAppShortcut({ key: 'r' }, { mode: 'live' })).toBe('random-seed');
    expect(resolveAppShortcut({ key: 'g' }, { mode: 'live' })).toBe('regenerate');
    expect(resolveAppShortcut({ key: 'e' }, { mode: 'live' })).toBe('export-svg');
    expect(resolveAppShortcut({ key: 'p' }, { mode: 'live' })).toBe('next-palette');
    expect(resolveAppShortcut({ key: 'm' }, { mode: 'live' })).toBe('set-motion');
    expect(resolveAppShortcut({ key: 'M' }, { mode: 'motion' })).toBe('set-motion');
    expect(resolveAppShortcut({ key: ' ' }, { mode: 'motion' })).toBe('play');
    expect(resolveAppShortcut({ key: 'm' }, { mode: 'brand-kit' })).toBeNull();
    expect(resolveAppShortcut({ key: '4' }, { mode: 'live' })).toBe('set-brand-kit');
    expect(resolveAppShortcut({ key: 'b' }, { mode: 'live' })).toBe('set-brand-kit');
    expect(resolveAppShortcut({ key: ' ', interactiveTarget: true }, { mode: 'live' })).toBeNull();
    expect(resolveAppShortcut({ key: 'r' }, { mode: 'live', galleryOpen: true })).toBeNull();
    expect(resolveAppShortcut({ key: 'g' }, { mode: 'live', catalogOpen: true })).toBeNull();
    expect(resolveAppShortcut({ key: 'e' }, { mode: 'asset-generator' })).toBeNull();
  });

  it('only closes the catalog with Escape while overlays block commands', () => {
    expect(resolveAppShortcut({ key: 'Escape' }, { mode: 'live', catalogOpen: true })).toBe('close-catalog');
    expect(resolveAppShortcut({ key: 'Escape' }, { mode: 'live', galleryOpen: true })).toBeNull();
  });
});
