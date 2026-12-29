import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import type { WorkspaceSidebarProps } from './types.js';
import { useWorkspaceConfig } from './workspace-contexts.js';
import { studioStyles } from '../../styles/studio.stylex';
import { inputStyles } from '../../styles/components.stylex';
import { BRAND_FORMATS } from '../../brand-kit/formats.js';
import type { BrandFormatId } from '../../brand-kit/types.js';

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
      hint: 'Local workspace',
      body: 'Build reusable brand assets from the palette currently applied to the canvas. Kits and logo marks stay in this browser.',
    };
  }
  return {
    title: 'Palette Editor',
    hint: 'Color roles',
    body: 'Edit semantic palette roles for the live scene. Duplicate a built-in to customize it. Brand kits now live in the Brand mode.',
  };
}

export function ModeContextPanel({ mode, setMode }: Pick<WorkspaceSidebarProps, 'mode' | 'setMode'>) {
  const { previewSvg, config, handlers } = useWorkspaceConfig();
  if (mode === 'live' || mode === 'motion') return null;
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
      {(mode === 'palette-editor' || mode === 'brand-kit') && (
        <img
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewSvg)}`}
          alt="Current creation preview"
          {...stylex.props(studioStyles.previewImage)}
        />
      )}
      {mode === 'brand-kit' && (
        <label {...stylex.props(studioStyles.field)}>
          Preview format
          <select
            value={
              Object.values(BRAND_FORMATS).find(
                (format) =>
                  format.canvas.width === config.canvas.width && format.canvas.height === config.canvas.height,
              )?.id ?? 'custom'
            }
            onChange={(event) => {
              const format = BRAND_FORMATS[event.target.value as BrandFormatId];
              if (format) handlers.commitConfig({ ...config, canvas: { ...config.canvas, ...format.canvas } });
            }}
            {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
          >
            <option value="custom" disabled>
              Current format
            </option>
            {Object.values(BRAND_FORMATS).map((format) => (
              <option key={format.id} value={format.id}>
                {format.label} · {format.canvas.width} × {format.canvas.height}
              </option>
            ))}
          </select>
        </label>
      )}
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
