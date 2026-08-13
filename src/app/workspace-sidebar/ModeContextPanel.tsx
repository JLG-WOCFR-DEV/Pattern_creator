import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import type { WorkspaceSidebarProps } from './types.js';

export function ModeContextPanel({ mode, setMode }: Pick<WorkspaceSidebarProps, 'mode' | 'setMode'>) {
  if (mode === 'live') return null;

  const isAssets = mode === 'asset-generator';

  return (
    <section {...stylex.props(workspaceStyles.modeContext)} aria-labelledby="mode-context-title">
      <div {...stylex.props(workspaceStyles.quickStartHeader)}>
        <span id="mode-context-title" {...stylex.props(workspaceStyles.eyebrow)}>
          {isAssets ? 'Asset Generator' : 'Palette Editor'}
        </span>
        <span {...stylex.props(workspaceStyles.quickHint)}>{isAssets ? 'Export icons' : 'Brand pack'}</span>
      </div>
      <p {...stylex.props(workspaceStyles.usageDescription)}>
        {isAssets
          ? 'Search production-ready SVG assets, preview reveal directions, then copy or download a single asset. Palette comes from your current Create workspace.'
          : 'Create a kit, import a logo, pick formats, then export a multi-PNG brand pack from the editor. Role locks stay with the kit.'}
      </p>
      <div {...stylex.props(workspaceStyles.modeContextActions)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.primary, workspaceStyles.primaryAction)}
          onClick={() => setMode('live')}
        >
          Back to Create
        </Button>
      </div>
    </section>
  );
}
