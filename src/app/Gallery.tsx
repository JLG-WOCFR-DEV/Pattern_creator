import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Dialog } from '@base-ui/react/dialog';
import { Button } from '@base-ui/react/button';
import type { GeneratorConfig } from '../generator/types.js';
import { DEFAULT_CONFIG } from './app-config.js';
import { useCollectionRefresh } from './hooks/useCollectionRefresh.js';
import { GALLERY_TAGS, type GalleryTag } from '../templates/gallery-tags.js';
import {
  loadGallery,
  deleteSnapshot,
  restoreSnapshot,
  isRasterThumbnail,
  type GallerySnapshot,
} from '../templates/gallery-manager.js';
import { persistFailureMessage, storageUsage } from '../utils/safe-storage.js';
import { catalogStyles, galleryStyles, buttonStyles, templateStyles } from '../styles/components.stylex';
import { workspaceStyles } from '../styles/workspace.stylex';
import { lightenSavedCreations, saveCreation } from './saved-creations.js';

interface GalleryProps {
  config: GeneratorConfig;
  svgOutput: string;
  onLoad: (snap: GallerySnapshot) => void;
  open: boolean;
  onClose: () => void;
}

const TAG_LABELS: Record<GalleryTag, string> = {
  hero: 'Hero',
  social: 'Social',
  story: 'Story',
  tile: 'Tile',
  motion: 'Motion',
  custom: 'Custom',
};

type GalleryState = {
  filterTag: GalleryTag | 'all';
  pendingDelete: GallerySnapshot | null;
  saveError: string;
  saveName: string;
  showSave: boolean;
  snapshots: GallerySnapshot[];
  /** Characters stored by this origin, read together with the list. */
  usage: number;
};

function readGallery(): Pick<GalleryState, 'snapshots' | 'usage'> {
  return { snapshots: loadGallery(DEFAULT_CONFIG), usage: storageUsage() };
}

function createGalleryState(): GalleryState {
  return {
    filterTag: 'all',
    pendingDelete: null,
    saveError: '',
    saveName: '',
    showSave: false,
    ...readGallery(),
  };
}

function galleryReducer(state: GalleryState, patch: Partial<GalleryState>): GalleryState {
  return { ...state, ...patch };
}

export function Gallery({ config, onLoad, open, onClose }: GalleryProps) {
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [state, updateState] = useReducer(galleryReducer, undefined, createGalleryState);
  useCollectionRefresh('gallery', () => updateState({ ...readGallery() }));
  const { filterTag, pendingDelete, saveError, saveName, showSave, snapshots, usage } = state;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void lightenSavedCreations().then((count) => {
      if (count > 0 && !cancelled) updateState({ ...readGallery() });
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!pendingDelete) return;
    const timer = window.setTimeout(() => updateState({ pendingDelete: null }), 5000);
    return () => window.clearTimeout(timer);
  }, [pendingDelete]);

  const visibleSnapshots = useMemo(() => {
    if (filterTag === 'all') return snapshots;
    return snapshots.filter((snap) => snap.tags.includes(filterTag));
  }, [filterTag, snapshots]);

  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const name = saveName.trim() || `Creation ${snapshots.length + 1}`;
      const saved = await saveCreation(name, config);
      if (!saved) throw new Error('storage');
      updateState({
        pendingDelete: null,
        saveError: '',
        saveName: '',
        showSave: false,
        ...readGallery(),
      });
    } catch {
      updateState({ saveError: 'Could not save this creation. Download a project file to keep your work.' });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    const removed = deleteSnapshot(id, DEFAULT_CONFIG);
    const next = readGallery();
    if (!removed) {
      updateState({ ...next, saveError: persistFailureMessage('quota') });
      return;
    }
    updateState({ pendingDelete: removed, saveError: '', ...next });
  };

  const handleUndoDelete = () => {
    if (!pendingDelete) return;
    const restored = restoreSnapshot(pendingDelete, DEFAULT_CONFIG);
    if (!restored) {
      updateState({ saveError: 'Browser storage is full. Download a project file to keep this creation.' });
      return;
    }
    updateState({ pendingDelete: null, saveError: '', ...readGallery() });
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop {...stylex.props(catalogStyles.overlay)} />
        <Dialog.Popup {...stylex.props(catalogStyles.panel)}>
          <div {...stylex.props(catalogStyles.header)}>
            <Dialog.Title {...stylex.props(catalogStyles.title)}>Saved creations</Dialog.Title>
            <Dialog.Close {...stylex.props(buttonStyles.closeBtn)} aria-label="Close saved creations">
              Close
            </Dialog.Close>
          </div>

          <div {...stylex.props(catalogStyles.body)}>
            <div {...stylex.props(catalogStyles.controlsRow)}>
              <Button {...stylex.props(catalogStyles.toggleAll)} onClick={() => updateState({ showSave: !showSave })}>
                {showSave ? 'Cancel' : '+ Save Current'}
              </Button>
              <span {...stylex.props(galleryStyles.storageUsage)}>
                Browser storage: {(usage / 1_000_000).toFixed(1)} of about 5 MB used
              </span>
            </div>

            {showSave && (
              <div {...stylex.props(templateStyles.saveRow)} style={{ marginBottom: 16 }}>
                <input
                  {...stylex.props(templateStyles.nameInput)}
                  type="text"
                  placeholder="Creation name…"
                  value={saveName}
                  onChange={(e) => updateState({ saveName: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                  aria-label="Creation name"
                />
                <Button {...stylex.props(buttonStyles.saveBtn)} onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : 'Save'}
                </Button>
              </div>
            )}

            {snapshots.length > 0 && (
              <div
                role="group"
                aria-label="Filter saved creations by tag"
                {...stylex.props(workspaceStyles.galleryFilterRow)}
              >
                <button
                  type="button"
                  aria-pressed={filterTag === 'all'}
                  onClick={() => updateState({ filterTag: 'all' })}
                  {...stylex.props(
                    workspaceStyles.galleryFilterChip,
                    filterTag === 'all' && workspaceStyles.galleryFilterChipActive,
                  )}
                >
                  All
                </button>
                {GALLERY_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={filterTag === tag}
                    onClick={() => updateState({ filterTag: tag })}
                    {...stylex.props(
                      workspaceStyles.galleryFilterChip,
                      filterTag === tag && workspaceStyles.galleryFilterChipActive,
                    )}
                  >
                    {TAG_LABELS[tag]}
                  </button>
                ))}
              </div>
            )}

            {saveError && (
              <div role="status" aria-live="polite" {...stylex.props(workspaceStyles.undoBanner)}>
                <span>{saveError}</span>
              </div>
            )}

            {pendingDelete && (
              <div role="status" aria-live="polite" {...stylex.props(workspaceStyles.undoBanner)}>
                <span>
                  Deleted <strong>{pendingDelete.name}</strong>
                </span>
                <Button {...stylex.props(buttonStyles.base)} onClick={handleUndoDelete}>
                  Undo
                </Button>
              </div>
            )}

            {snapshots.length === 0 ? (
              <div {...stylex.props(workspaceStyles.emptyState)}>
                <span {...stylex.props(workspaceStyles.emptyStateTitle)}>No saved creations yet</span>
                <span>
                  Save the current composition to revisit it later. Creations stay in this browser. Export a project
                  file for a portable copy.
                </span>
                <Button
                  {...stylex.props(buttonStyles.base, buttonStyles.primary)}
                  onClick={() => updateState({ showSave: true })}
                >
                  Save current pattern
                </Button>
              </div>
            ) : visibleSnapshots.length === 0 ? (
              <div {...stylex.props(workspaceStyles.emptyState)}>
                <span {...stylex.props(workspaceStyles.emptyStateTitle)}>No creations match this tag</span>
                <span>Try another filter or save a new composition under this look.</span>
                <Button {...stylex.props(buttonStyles.base)} onClick={() => updateState({ filterTag: 'all' })}>
                  Show all
                </Button>
              </div>
            ) : (
              <div {...stylex.props(galleryStyles.grid)}>
                {visibleSnapshots.map((snap) => (
                  <div key={snap.id} {...stylex.props(galleryStyles.card)}>
                    <Button
                      {...stylex.props(galleryStyles.thumb)}
                      onClick={() => {
                        onLoad(snap);
                        onClose();
                      }}
                      aria-label={`Open creation ${snap.name}`}
                    >
                      {isRasterThumbnail(snap.thumb) ? (
                        <img src={snap.thumb} alt="" {...stylex.props(galleryStyles.thumbPreview)} />
                      ) : (
                        <div
                          {...stylex.props(galleryStyles.thumbPreview)}
                          className="gallery-thumb-preview"
                          dangerouslySetInnerHTML={{ __html: snap.thumb }}
                        />
                      )}
                    </Button>
                    <div {...stylex.props(galleryStyles.cardInfo)}>
                      <span {...stylex.props(galleryStyles.cardName)}>{snap.name}</span>
                      <Button
                        {...stylex.props(buttonStyles.deleteBtn)}
                        onClick={() => handleDelete(snap.id)}
                        title="Delete"
                        aria-label={`Delete creation ${snap.name}`}
                      >
                        ✕
                      </Button>
                    </div>
                    <div {...stylex.props(workspaceStyles.galleryTagList)}>
                      {snap.tags.map((tag) => (
                        <span key={tag} {...stylex.props(workspaceStyles.galleryTagPill)}>
                          {TAG_LABELS[tag]}
                        </span>
                      ))}
                    </div>
                    <span {...stylex.props(galleryStyles.cardDate)}>
                      {new Date(snap.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
