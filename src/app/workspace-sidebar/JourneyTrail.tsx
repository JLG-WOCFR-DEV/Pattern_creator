import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import type { AppMode } from '../workspace-types.js';

export type CreateStep = 'look' | 'generate' | 'export';

const CREATE_STEPS: Array<{ id: CreateStep; label: string; jump: string; targetId: string }> = [
  { id: 'look', label: 'Look', jump: 'Jump to looks', targetId: 'create-step-look' },
  { id: 'generate', label: 'Generate', jump: 'Jump to the seed action', targetId: 'create-step-generate' },
  { id: 'export', label: 'Export', jump: 'Jump to formats', targetId: 'create-step-export' },
];

function modeCrumbLabel(mode: AppMode): string {
  if (mode === 'asset-generator') return 'Assets';
  if (mode === 'palette-editor') return 'Palettes';
  if (mode === 'brand-kit') return 'Brand';
  return 'Create';
}

function scrollToId(targetId: string) {
  const el = document.getElementById(targetId);
  if (!el) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  const focusable = el.querySelector<HTMLElement>('button, [href], input, [tabindex="0"]');
  focusable?.focus();
}

export function focusCreateStep(step: CreateStep) {
  const target = CREATE_STEPS.find((item) => item.id === step);
  if (target) scrollToId(target.targetId);
}

export function CreatePath() {
  return (
    <nav aria-label="Create path" {...stylex.props(workspaceStyles.createPath)}>
      {CREATE_STEPS.map((step, index) => (
        <span key={step.id} {...stylex.props(workspaceStyles.createPathItem)}>
          {index > 0 && (
            <span aria-hidden="true" {...stylex.props(workspaceStyles.createPathSep)}>
              →
            </span>
          )}
          <button
            type="button"
            aria-label={step.jump}
            {...stylex.props(workspaceStyles.createPathStep)}
            onClick={() => scrollToId(step.targetId)}
          >
            {step.label}
          </button>
        </span>
      ))}
    </nav>
  );
}

export function WorkspaceCrumb({
  mode,
  compareOpen,
  onCreate,
}: {
  mode: AppMode;
  compareOpen: boolean;
  onCreate: () => void;
}) {
  const here = compareOpen ? 'Compare' : modeCrumbLabel(mode);
  return (
    <nav aria-label="Workspace path" {...stylex.props(workspaceStyles.workspaceCrumb)}>
      {mode === 'live' && !compareOpen ? (
        <span {...stylex.props(workspaceStyles.workspaceCrumbHere)}>Create</span>
      ) : (
        <>
          <Button {...stylex.props(workspaceStyles.workspaceCrumbLink)} onClick={onCreate}>
            Create
          </Button>
          <span aria-hidden="true" {...stylex.props(workspaceStyles.createPathSep)}>
            ›
          </span>
          <span {...stylex.props(workspaceStyles.workspaceCrumbHere)}>{here}</span>
        </>
      )}
    </nav>
  );
}
