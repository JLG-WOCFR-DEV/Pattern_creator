import { useEffect, useRef, useState } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import type { AppMode } from '../workspace-types.js';
import { stepFromTops, type CreateStep } from './create-path.js';

export type { CreateStep };

const RECIPE_STEPS: Array<{ id: CreateStep; label: string; jump: string; targetId: string }> = [
  { id: 'look', label: 'Look', jump: 'Jump to looks', targetId: 'create-step-look' },
  { id: 'generate', label: 'Generate', jump: 'Jump to the seed action', targetId: 'create-step-generate' },
  { id: 'export', label: 'Export', jump: 'Jump to formats', targetId: 'create-step-export' },
];

const DEEPEN_STEPS: Array<{ id: CreateStep; label: string; jump: string; targetId: string }> = [
  { id: 'craft', label: 'Craft', jump: 'Jump to craft', targetId: 'create-step-craft' },
  { id: 'motion', label: 'Motion', jump: 'Jump to motion', targetId: 'create-step-motion' },
  { id: 'advanced', label: 'More', jump: 'Jump to advanced', targetId: 'create-step-advanced' },
];

const ALL_STEPS = [...RECIPE_STEPS, ...DEEPEN_STEPS];

function modeCrumbLabel(mode: AppMode): string {
  if (mode === 'motion') return 'Motion';
  if (mode === 'asset-generator') return 'Assets';
  if (mode === 'palette-editor') return 'Palettes';
  if (mode === 'brand-kit') return 'Brand';
  return 'Create';
}

function scrollToId(targetId: string) {
  const el = document.getElementById(targetId);
  if (!el) return;
  if (el instanceof HTMLDetailsElement) el.open = true;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  const focusable = el.querySelector<HTMLElement>('button, [href], input, summary, [tabindex="0"]');
  focusable?.focus({ preventScroll: true });
}

function nearestStep(): CreateStep {
  return stepFromTops(
    ALL_STEPS.map((step) => {
      const el = document.getElementById(step.targetId);
      return { id: step.id, top: el ? el.getBoundingClientRect().top : Number.POSITIVE_INFINITY };
    }),
  );
}

export function CreatePath() {
  const [current, setCurrent] = useState<CreateStep>('look');
  const pinnedUntil = useRef(0);

  useEffect(() => {
    const sidebar = document.querySelector('.sidebar');
    if (!(sidebar instanceof HTMLElement)) return;
    const update = () => {
      if (performance.now() < pinnedUntil.current) return;
      setCurrent(nearestStep());
    };
    update();
    sidebar.addEventListener('scroll', update, { passive: true });
    sidebar.addEventListener('scrollend', update);
    return () => {
      sidebar.removeEventListener('scroll', update);
      sidebar.removeEventListener('scrollend', update);
    };
  }, []);

  const jump = (step: (typeof ALL_STEPS)[number]) => {
    // oxlint-disable-next-line react/purity -- This callback runs on click, never during render.
    pinnedUntil.current = performance.now() + 600;
    setCurrent(step.id);
    scrollToId(step.targetId);
  };

  const renderStep = (step: (typeof ALL_STEPS)[number], sep: 'arrow' | 'dot') => (
    <span key={step.id} {...stylex.props(workspaceStyles.createPathItem)}>
      <span aria-hidden="true" {...stylex.props(workspaceStyles.createPathSep)}>
        {sep === 'arrow' ? '→' : '·'}
      </span>
      <button
        type="button"
        aria-label={`${step.label}: ${step.jump}`}
        aria-current={current === step.id ? 'step' : undefined}
        {...stylex.props(workspaceStyles.createPathStep, current === step.id && workspaceStyles.createPathStepCurrent)}
        onClick={() => jump(step)}
      >
        {step.label}
      </button>
    </span>
  );

  const first = RECIPE_STEPS[0]!;
  return (
    <nav aria-label="Create path" {...stylex.props(workspaceStyles.createPath)}>
      <span {...stylex.props(workspaceStyles.createPathItem)}>
        <button
          type="button"
          aria-label={`${first.label}: ${first.jump}`}
          aria-current={current === first.id ? 'step' : undefined}
          {...stylex.props(
            workspaceStyles.createPathStep,
            current === first.id && workspaceStyles.createPathStepCurrent,
          )}
          onClick={() => jump(first)}
        >
          {first.label}
        </button>
      </span>
      {RECIPE_STEPS.slice(1).map((step) => renderStep(step, 'arrow'))}
      {DEEPEN_STEPS.map((step) => renderStep(step, 'dot'))}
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
