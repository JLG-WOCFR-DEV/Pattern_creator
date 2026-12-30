import { memo, Suspense, type ComponentProps, type Dispatch, type SetStateAction } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import { retryableLazy } from './components/retryable-lazy.js';
import type { PatternCatalog as PatternCatalogComponent } from './PatternCatalog.js';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig } from '../generator/types.js';
import { workspaceStyles } from '../styles/workspace.stylex';
import type { GallerySnapshot } from '../templates/gallery-manager.js';
import type { MobileView } from './workspace-types.js';

const patternCatalog = retryableLazy(() => import('./PatternCatalog.js').then((module) => module.PatternCatalog));
const gallery = retryableLazy(() => import('./Gallery.js').then((module) => module.Gallery));

const PatternCatalog = patternCatalog.Surface;
const Gallery = gallery.Surface;

interface WorkspaceOverlaysProps {
  catalogOpen: boolean;
  config: GeneratorConfig;
  galleryOpen: boolean;
  mobileView: MobileView;
  onCloseCatalog: () => void;
  onCloseGallery: () => void;
  onLoadSnapshot: (snapshot: GallerySnapshot) => void;
  onTogglePattern: ComponentProps<typeof PatternCatalogComponent>['onToggle'];
  onSetPatternsEnabled: ComponentProps<typeof PatternCatalogComponent>['onSetEnabled'];
  onPatternsChanged: ComponentProps<typeof PatternCatalogComponent>['onPatternsChanged'];
  setMobileView: Dispatch<SetStateAction<MobileView>>;
  statusMessage: string;
  svgOutput: string;
}

export const WorkspaceOverlays = memo(function WorkspaceOverlays({
  catalogOpen,
  config,
  galleryOpen,
  mobileView,
  onCloseCatalog,
  onCloseGallery,
  onLoadSnapshot,
  onTogglePattern,
  onSetPatternsEnabled,
  onPatternsChanged,
  setMobileView,
  statusMessage,
  svgOutput,
}: WorkspaceOverlaysProps) {
  return (
    <>
      <nav {...stylex.props(workspaceStyles.mobileNav)} aria-label="Mobile workspace view">
        <button
          type="button"
          {...stylex.props(
            workspaceStyles.mobileNavButton,
            mobileView === 'preview' && workspaceStyles.mobileNavButtonActive,
          )}
          onClick={() => setMobileView('preview')}
          aria-pressed={mobileView === 'preview'}
        >
          Preview
        </button>
        <button
          type="button"
          {...stylex.props(
            workspaceStyles.mobileNavButton,
            mobileView === 'controls' && workspaceStyles.mobileNavButtonActive,
          )}
          onClick={() => setMobileView('controls')}
          aria-pressed={mobileView === 'controls'}
        >
          Controls
        </button>
      </nav>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          {...stylex.props(
            workspaceStyles.toast,
            /fail|error|blocked|unavailable|could not/i.test(statusMessage) && workspaceStyles.toastError,
            /exported|copied|saved|applied|shared|restored|undo/i.test(statusMessage) &&
              !/fail|error|blocked|unavailable|could not/i.test(statusMessage) &&
              workspaceStyles.toastSuccess,
          )}
        >
          {/fail|error|blocked|unavailable|could not/i.test(statusMessage) ? (
            <span aria-hidden="true" {...stylex.props(workspaceStyles.toastIcon, workspaceStyles.toastIconError)}>
              !
            </span>
          ) : /exported|copied|saved|applied|shared|restored|undo/i.test(statusMessage) ? (
            <span aria-hidden="true" {...stylex.props(workspaceStyles.toastIcon, workspaceStyles.toastIconSuccess)}>
              ✓
            </span>
          ) : null}
          <span {...stylex.props(workspaceStyles.toastBody)}>{statusMessage}</span>
        </div>
      )}

      {catalogOpen && (
        <ErrorBoundary kind="overlay" name="Pattern catalog" onRetry={patternCatalog.retry} onLeave={onCloseCatalog}>
          <Suspense
            fallback={
              <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.toast)}>
                Loading catalog…
              </div>
            }
          >
            <PatternCatalog
              enabledPatterns={config.enabledPatterns}
              onToggle={onTogglePattern}
              onSetEnabled={onSetPatternsEnabled}
              onPatternsChanged={onPatternsChanged}
              paletteId={config.paletteId}
              open
              onClose={onCloseCatalog}
              phosphorWeight={config.phosphorWeight}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {galleryOpen && (
        <ErrorBoundary kind="overlay" name="Saved creations" onRetry={gallery.retry} onLeave={onCloseGallery}>
          <Suspense
            fallback={
              <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.toast)}>
                Loading gallery…
              </div>
            }
          >
            <Gallery config={config} svgOutput={svgOutput} onLoad={onLoadSnapshot} open onClose={onCloseGallery} />
          </Suspense>
        </ErrorBoundary>
      )}
    </>
  );
});
