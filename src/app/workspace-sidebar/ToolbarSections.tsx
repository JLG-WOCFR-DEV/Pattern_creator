import { memo } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles, toolbarStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { useWorkspaceExports } from './workspace-contexts.js';
import type { WorkspaceSidebarProps } from './types.js';

export function CommandToolbar({
  onOpenCatalog,
  onOpenGallery,
}: Pick<WorkspaceSidebarProps, 'onOpenCatalog' | 'onOpenGallery'>) {
  return (
    <section aria-labelledby="workspace-actions-title" {...stylex.props(toolbarStyles.section)}>
      <span id="workspace-actions-title" {...stylex.props(toolbarStyles.sectionTitle)}>
        Workspace
      </span>
      <div {...stylex.props(toolbarStyles.toolbar)}>
        <Button {...stylex.props(buttonStyles.base, buttonStyles.ghost)} onClick={onOpenCatalog} title="C">
          Patterns
        </Button>
        <Button {...stylex.props(buttonStyles.base, buttonStyles.ghost)} onClick={onOpenGallery} title="V">
          Browse saved creations
        </Button>
      </div>
    </section>
  );
}

export const ExportToolbar = memo(function ExportToolbar({ flush }: { flush?: boolean }) {
  const { onOpenExport } = useWorkspaceExports();
  return (
    <section
      id="create-step-export"
      aria-label="Export"
      {...stylex.props(toolbarStyles.section, flush && toolbarStyles.flushSection, workspaceStyles.createStepAnchor)}
    >
      <Button {...stylex.props(buttonStyles.base)} onClick={onOpenExport}>
        Export settings…
      </Button>
    </section>
  );
});
