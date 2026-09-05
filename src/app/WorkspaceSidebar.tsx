import { memo } from 'react';
import * as stylex from '@stylexjs/stylex';
import { appendClassName } from './append-class-name.js';
import { appStyles } from '../styles/components.stylex';
import { workspaceStyles } from '../styles/workspace.stylex';
import { ConfigEditProvider } from './components/ConfigEditContext.js';
import { AdvancedControls } from './workspace-sidebar/AdvancedControls.js';
import { CompareContextPanel } from './workspace-sidebar/CompareContextPanel.js';
import { ModeContextPanel } from './workspace-sidebar/ModeContextPanel.js';
import { ModeToggle } from './workspace-sidebar/ModeToggle.js';
import { PrimaryMotionControls } from './workspace-sidebar/PrimaryMotionControls.js';
import { QuickStart } from './workspace-sidebar/QuickStart.js';
import { ShortcutHints } from './workspace-sidebar/ShortcutHints.js';
import { CommandToolbar } from './workspace-sidebar/ToolbarSections.js';
import { useWorkspaceConfig } from './workspace-sidebar/workspace-contexts.js';
import type { WorkspaceSidebarProps } from './workspace-sidebar/types.js';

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
            <PrimaryMotionControls />
            <AdvancedControls mode={mode} onOpenCatalog={onOpenCatalog} setMode={setMode} />
          </ConfigEditProvider>
          <CommandToolbar onOpenCatalog={onOpenCatalog} onOpenGallery={onOpenGallery} />
          <ShortcutHints />
        </>
      ) : (
        <ModeContextPanel mode={mode} setMode={setMode} />
      )}
    </aside>
  );
});
