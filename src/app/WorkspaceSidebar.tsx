import * as stylex from '@stylexjs/stylex';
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
import { CommandToolbar, PlaybackControls } from './workspace-sidebar/ToolbarSections.js';
import type { WorkspaceSidebarProps } from './workspace-sidebar/types.js';

function appendClassName(props: ReturnType<typeof stylex.props>, className: string): ReturnType<typeof stylex.props> {
  return { ...props, className: `${props.className ?? ''} ${className}`.trim() };
}

export function WorkspaceSidebar(props: WorkspaceSidebarProps) {
  const sidebarProps = appendClassName(
    stylex.props(appStyles.sidebar, props.mobileView === 'preview' && workspaceStyles.mobileHidden),
    'sidebar',
  );

  return (
    <aside {...sidebarProps} aria-label="Pattern controls">
      <ModeToggle {...props} />
      {props.mode === 'live' && props.compareOpen ? (
        <CompareContextPanel {...props} />
      ) : props.mode === 'live' ? (
        <>
          <QuickStart {...props} />
          <CommandToolbar {...props} />
          <PlaybackControls {...props} />
          <ConfigEditProvider lifecycle={props.handlers.configEdit}>
            <PrimaryMotionControls {...props} />
            <AdvancedControls {...props} />
          </ConfigEditProvider>
          <ShortcutHints />
        </>
      ) : (
        <ModeContextPanel {...props} />
      )}
    </aside>
  );
}
