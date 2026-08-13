import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import type { WorkspaceSidebarProps } from './types.js';

function modeContextCopy(mode: WorkspaceSidebarProps['mode']): { title: string; hint: string; body: string } {
  if (mode === 'asset-generator') {
    return {
      title: 'Asset Generator',
      hint: 'Export icons',
      body: 'Search production-ready SVG assets, preview reveal directions, then copy or download a single asset. Palette comes from your current Create workspace.',
    };
  }
  if (mode === 'brand-kit') {
    return {
      title: 'Brand Kit',
      hint: 'Export pack',
      body: 'Create a kit, import a logo, pick formats, then export a multi-PNG brand pack ZIP. Role locks stay with the kit. Logo marks stay off share URLs.',
    };
  }
  return {
    title: 'Palette Editor',
    hint: 'Color roles',
    body: 'Edit semantic palette roles for the live scene. Duplicate a built-in to customize it. Brand kits now live in the Brand mode.',
  };
}

export function ModeContextPanel({ mode, setMode }: Pick<WorkspaceSidebarProps, 'mode' | 'setMode'>) {
  if (mode === 'live') return null;
  const copy = modeContextCopy(mode);

  return (
    <section {...stylex.props(workspaceStyles.modeContext)} aria-labelledby="mode-context-title">
      <div {...stylex.props(workspaceStyles.quickStartHeader)}>
        <span id="mode-context-title" {...stylex.props(workspaceStyles.eyebrow)}>
          {copy.title}
        </span>
        <span {...stylex.props(workspaceStyles.quickHint)}>{copy.hint}</span>
      </div>
      <p {...stylex.props(workspaceStyles.usageDescription)}>{copy.body}</p>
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
