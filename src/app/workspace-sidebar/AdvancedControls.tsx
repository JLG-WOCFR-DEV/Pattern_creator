import { memo, startTransition, Suspense, useEffect, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { ErrorBoundary } from '../components/ErrorBoundary.js';
import { whenIdle } from '../../utils/when-idle.js';
import { advancedPanels } from '../lazy-surfaces.js';
import type { WorkspaceSidebarProps } from './types.js';

const AdvancedPanels = advancedPanels.Surface;

export const AdvancedControls = memo(function AdvancedControls(
  props: Pick<WorkspaceSidebarProps, 'mode' | 'onOpenCatalog' | 'setMode'>,
) {
  const details = useRef<HTMLDetailsElement>(null);
  // The panels join the page once downloaded, or as soon as the section is opened.
  const [mounted, setMounted] = useState(advancedPanels.isLoaded);
  useEffect(() => {
    if (mounted) return;
    let active = true;
    const cancel = whenIdle(() => {
      void advancedPanels.preload().then((ready) => {
        if (ready && active) startTransition(() => setMounted(true));
      });
    });
    return () => {
      active = false;
      cancel();
    };
  }, [mounted]);

  return (
    <details
      ref={details}
      id="create-step-advanced"
      onToggle={(event) => {
        if (event.currentTarget.open) setMounted(true);
      }}
      {...stylex.props(workspaceStyles.advanced, workspaceStyles.createStepAnchor)}
    >
      <summary {...stylex.props(workspaceStyles.advancedSummary)}>Advanced controls</summary>
      {mounted && (
        <ErrorBoundary
          kind="surface"
          name="Advanced controls"
          onRetry={advancedPanels.retry}
          onLeave={() => {
            if (details.current) details.current.open = false;
          }}
        >
          <Suspense
            fallback={
              <div role="status" aria-busy="true" {...stylex.props(workspaceStyles.loadingState)}>
                Loading advanced controls…
              </div>
            }
          >
            <AdvancedPanels {...props} />
          </Suspense>
        </ErrorBoundary>
      )}
    </details>
  );
});
