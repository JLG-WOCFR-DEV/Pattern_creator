import { useEffect, useMemo, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Dialog } from '@base-ui/react/dialog';
import { Button } from '@base-ui/react/button';
import type { GeneratorConfig } from '../generator/types.js';
import { DEFAULT_CONFIG } from './app-config.js';
import { GALLERY_TAGS, type GalleryTag } from '../templates/gallery-tags.js';
import {
  loadGallery,
  saveSnapshot,
  deleteSnapshot,
  restoreSnapshot,
  type GallerySnapshot,
} from '../templates/gallery-manager.js';
import { persistFailureMessage } from '../utils/safe-storage.js';
import { catalogStyles, galleryStyles, buttonStyles, templateStyles } from '../styles/components.stylex';
import { workspaceStyles } from '../styles/workspace.stylex';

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

export function Gallery({ config, svgOutput, onLoad, open, onClose }: GalleryProps) {
  const [snapshots, setSnapshots] = useState(() => loadGallery(DEFAULT_CONFIG));
  const [saveName, setSaveName] = useState('');
  const [showSave, setShowSave] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<GallerySnapshot | null>(null);
  const [filterTag, setFilterTag] = useState<GalleryTag | 'all'>('all');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSnapshots(loadGallery(DEFAULT_CONFIG));
    setShowSave(false);
    setSaveName('');
    setFilterTag('all');
    setSaveError('');
  }, [open]);

  useEffect(() => {
    if (!pendingDelete) return;
    const timer = window.setTimeout(() => setPendingDelete(null), 5000);
    return () => window.clearTimeout(timer);
  }, [pendingDelete]);

  const visibleSnapshots = useMemo(() => {
    if (filterTag === 'all') return snapshots;
    return snapshots.filter((snap) => snap.tags.includes(filterTag));
  }, [filterTag, snapshots]);

  const handleSave = () => {
    const name = saveName.trim() || `Pattern ${snapshots.length + 1}`;
    const saved = saveSnapshot(name, config, svgOutput, DEFAULT_CONFIG);
    setSnapshots(loadGallery(DEFAULT_CONFIG));
    if (!saved) {
      setSaveError('Gallery storage is full — could not save. Remove snapshots or brand kits.');
      return;
    }
    setSaveName('');
    setShowSave(false);
    setSaveError('');
    setPendingDelete(null);
  };

  const handleDelete = (id: string) => {
    const removed = deleteSnapshot(id, DEFAULT_CONFIG);
    setSnapshots(loadGallery(DEFAULT_CONFIG));
    if (!removed) {
      setSaveError(persistFailureMessage('quota'));
      return;
    }
    setPendingDelete(removed);
    setSaveError('');
  };

  const handleUndoDelete = () => {
    if (!pendingDelete) return;
    const restored = restoreSnapshot(pendingDelete, DEFAULT_CONFIG);
    if (!restored) {
      setSaveError('Gallery storage is full — could not save. Remove snapshots or brand kits.');
      return;
    }
    setPendingDelete(null);
    setSaveError('');
    setSnapshots(loadGallery(DEFAULT_CONFIG));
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
            <Dialog.Title {...stylex.props(catalogStyles.title)}>Gallery</Dialog.Title>
            <Dialog.Close {...stylex.props(buttonStyles.closeBtn)} aria-label="Close gallery">
              Close
            </Dialog.Close>
          </div>

          <div {...stylex.props(catalogStyles.body)}>
            <div {...stylex.props(catalogStyles.controlsRow)}>
              <Button {...stylex.props(catalogStyles.toggleAll)} onClick={() => setShowSave(!showSave)}>
                {showSave ? 'Cancel' : '+ Save Current'}
              </Button>
            </div>

            {showSave && (
              <div {...stylex.props(templateStyles.saveRow)} style={{ marginBottom: 16 }}>
                <input
                  {...stylex.props(templateStyles.nameInput)}
                  type="text"
                  placeholder="Snapshot name…"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                  aria-label="Snapshot name"
                />
                <Button {...stylex.props(buttonStyles.saveBtn)} onClick={handleSave}>
                  Save
                </Button>
              </div>
            )}

            {snapshots.length > 0 && (
              <div role="group" aria-label="Filter gallery by tag" {...stylex.props(workspaceStyles.galleryFilterRow)}>
                <button
                  type="button"
                  aria-pressed={filterTag === 'all'}
                  onClick={() => setFilterTag('all')}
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
                    onClick={() => setFilterTag(tag)}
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
                <span {...stylex.props(workspaceStyles.emptyStateTitle)}>No saved snapshots yet</span>
                <span>Save the current composition to revisit it later. Snapshots stay in this browser only.</span>
                <Button {...stylex.props(buttonStyles.base, buttonStyles.primary)} onClick={() => setShowSave(true)}>
                  Save current pattern
                </Button>
              </div>
            ) : visibleSnapshots.length === 0 ? (
              <div {...stylex.props(workspaceStyles.emptyState)}>
                <span {...stylex.props(workspaceStyles.emptyStateTitle)}>No snapshots match this tag</span>
                <span>Try another filter or save a new composition under this look.</span>
                <Button {...stylex.props(buttonStyles.base)} onClick={() => setFilterTag('all')}>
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
                      aria-label={`Load snapshot ${snap.name}`}
                    >
                      <div
                        {...stylex.props(galleryStyles.thumbPreview)}
                        className="gallery-thumb-preview"
                        dangerouslySetInnerHTML={{ __html: snap.thumb }}
                      />
                    </Button>
                    <div {...stylex.props(galleryStyles.cardInfo)}>
                      <span {...stylex.props(galleryStyles.cardName)}>{snap.name}</span>
                      <Button
                        {...stylex.props(buttonStyles.deleteBtn)}
                        onClick={() => handleDelete(snap.id)}
                        title="Delete"
                        aria-label={`Delete snapshot ${snap.name}`}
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
