import { memo, Suspense, useEffect } from 'react';
import * as stylex from '@stylexjs/stylex';
import { appendClassName } from './append-class-name.js';
import { appStyles } from '../styles/components.stylex';
import { workspaceStyles } from '../styles/workspace.stylex';
import { ConfigEditProvider } from './components/ConfigEditContext.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import { whenIdle } from '../utils/when-idle.js';
import { motionInspector, variantComparator } from './lazy-surfaces.js';
import { AdvancedControls } from './workspace-sidebar/AdvancedControls.js';
import { CompareContextPanel } from './workspace-sidebar/CompareContextPanel.js';
import { ModeContextPanel } from './workspace-sidebar/ModeContextPanel.js';
import { ModeToggle } from './workspace-sidebar/ModeToggle.js';
import { MotionSummary } from './motion/MotionSummary.js';
import { QuickStart } from './workspace-sidebar/QuickStart.js';
import { ShortcutHints } from './workspace-sidebar/ShortcutHints.js';
import { CommandToolbar } from './workspace-sidebar/ToolbarSections.js';
import { useWorkspaceConfig } from './workspace-sidebar/workspace-contexts.js';
import type { WorkspaceSidebarProps } from './workspace-sidebar/types.js';

const MotionInspector = motionInspector.Surface;

export const WorkspaceSidebar = memo(function WorkspaceSidebar({
  compareOpen,
  mobileView,
  mode,
  onCloseComparator,
  onOpenCatalog,
  onOpenComparator,
  onOpenGallery,
  onShowPreview,
  onStatusMessage,
  setMode,
  setTheme,
  theme,
}: WorkspaceSidebarProps) {
  const { handlers } = useWorkspaceConfig();
  useEffect(
    () =>
      whenIdle(() => {
        void motionInspector.preload();
        void variantComparator.preload();
      }),
    [],
  );
  const sidebarProps = appendClassName(
    stylex.props(appStyles.sidebar, mobileView === 'preview' && workspaceStyles.mobileHidden),
    'sidebar',
  );

  return (
    <aside {...sidebarProps} aria-label="Pattern controls">
      <ModeToggle compareOpen={compareOpen} mode={mode} setMode={setMode} setTheme={setTheme} theme={theme} />
      {mode === 'live' && compareOpen ? (
        <CompareContextPanel onCloseComparator={onCloseComparator} onStatusMessage={onStatusMessage} />
      ) : mode === 'live' ? (
        <>
          <QuickStart
            onOpenComparator={onOpenComparator}
            onShowPreview={onShowPreview}
            onStatusMessage={onStatusMessage}
          />
          <ConfigEditProvider lifecycle={handlers.configEdit}>
            <MotionSummary onEditMotion={() => setMode('motion')} />
            <AdvancedControls mode={mode} onOpenCatalog={onOpenCatalog} setMode={setMode} />
          </ConfigEditProvider>
          <CommandToolbar onOpenCatalog={onOpenCatalog} onOpenGallery={onOpenGallery} />
          <ShortcutHints />
        </>
      ) : mode === 'motion' ? (
        <ConfigEditProvider lifecycle={handlers.configEdit}>
          <ErrorBoundary
            kind="surface"
            name="Motion settings"
            onRetry={motionInspector.retry}
            onLeave={() => setMode('live')}
            leaveLabel="Back to Create"
          >
            <Suspense
              fallback={
                <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                  Loading motion settings…
                </div>
              }
            >
              <MotionInspector />
            </Suspense>
          </ErrorBoundary>
          <ShortcutHints />
        </ConfigEditProvider>
      ) : (
        <ModeContextPanel mode={mode} setMode={setMode} />
      )}
    </aside>
  );
});
