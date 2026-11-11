import { Component, createElement, use, type ComponentType, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles } from '../../styles/components.stylex';
import { resilienceStyles } from '../../styles/resilience.stylex';
import { DEFAULT_CONFIG } from '../app-config.js';
import { hasRecoveryCopy, lastValidDraftProject, restoreRecoveryCopy } from '../recovery-actions.js';

type BoundaryProps = {
  children: ReactNode;
  /** `root`: whole-app screen. `surface`: inline panel. `overlay`: centred over the canvas. */
  kind: 'root' | 'surface' | 'overlay';
  name?: string;
  onRetry?: () => void;
  onLeave?: () => void;
  leaveLabel?: string;
};

/** Catches render errors below it. A surface fallback retries by rendering the children again. */
export class ErrorBoundary extends Component<BoundaryProps, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Pattern Creator surface failed', error, info.componentStack);
  }

  retry = () => {
    this.props.onRetry?.();
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.kind === 'root') return <RootFallback error={error} />;
    const fallback = (
      <SurfaceFallback
        name={this.props.name ?? 'This panel'}
        leaveLabel={this.props.leaveLabel ?? 'Close'}
        onLeave={this.props.onLeave ?? (() => {})}
        onRetry={this.retry}
      />
    );
    return this.props.kind === 'overlay' ? (
      <div {...stylex.props(resilienceStyles.overlaySurface)}>{fallback}</div>
    ) : (
      fallback
    );
  }
}

/**
 * A lazily loaded surface whose import can be retried. `React.lazy` keeps a
 * failed import forever (a dropped connection, a redeploy); here `retry()`
 * forgets it so the boundary's "Try again" really loads the chunk again.
 */
export function retryableLazy<P extends object>(load: () => Promise<ComponentType<P>>) {
  let pending: Promise<ComponentType<P>> | null = null;
  const component = () => (pending ??= load());
  function RetryableSurface(props: P) {
    return createElement(use(component()), props);
  }
  return {
    Surface: RetryableSurface,
    retry: () => {
      pending = null;
    },
  };
}

function downloadDraftProject() {
  const text = lastValidDraftProject(DEFAULT_CONFIG);
  if (!text) return false;
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  anchor.download = 'pattern-creator-recovered.pattern.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
  return true;
}

/** Whole-app error screen: the draft in storage is untouched until the user acts. */
export function RootFallback({ error }: { error: Error }) {
  const canDownload = lastValidDraftProject(DEFAULT_CONFIG) !== null;
  const canRestore = hasRecoveryCopy(DEFAULT_CONFIG);
  return (
    <main {...stylex.props(resilienceStyles.screen)}>
      <section role="alert" aria-labelledby="app-error-title" {...stylex.props(resilienceStyles.panel)}>
        <h1 id="app-error-title" {...stylex.props(resilienceStyles.title)}>
          Pattern Creator stopped working
        </h1>
        <p {...stylex.props(resilienceStyles.body)}>
          Your draft is still saved in this browser. Reload to continue, or keep a copy first.
        </p>
        <div {...stylex.props(resilienceStyles.actions)}>
          <Button {...stylex.props(buttonStyles.base, buttonStyles.primary)} onClick={() => window.location.reload()}>
            Reload
          </Button>
          <Button {...stylex.props(buttonStyles.base)} disabled={!canDownload} onClick={downloadDraftProject}>
            Download project
          </Button>
          <Button
            {...stylex.props(buttonStyles.base)}
            disabled={!canRestore}
            title="Use the previous valid version of the draft. The current draft becomes the recovery copy."
            onClick={() => {
              if (restoreRecoveryCopy(DEFAULT_CONFIG)) window.location.reload();
            }}
          >
            Restore recovery copy
          </Button>
        </div>
        <details {...stylex.props(resilienceStyles.details)}>
          <summary>Technical details</summary>
          <code>{error.message}</code>
        </details>
      </section>
    </main>
  );
}

/** One surface failed; the canvas, the inspector and the draft keep working. */
export function SurfaceFallback({
  name,
  onRetry,
  onLeave,
  leaveLabel,
}: {
  name: string;
  onRetry: () => void;
  onLeave: () => void;
  leaveLabel: string;
}) {
  return (
    <section role="alert" aria-label={`${name} failed`} {...stylex.props(resilienceStyles.surface)}>
      <h2 {...stylex.props(resilienceStyles.title)}>{name} could not open</h2>
      <p {...stylex.props(resilienceStyles.body)}>Your creation and its draft are safe.</p>
      <div {...stylex.props(resilienceStyles.actions)}>
        <Button {...stylex.props(buttonStyles.base, buttonStyles.primary)} onClick={onRetry}>
          Try again
        </Button>
        <Button {...stylex.props(buttonStyles.base)} onClick={onLeave}>
          {leaveLabel}
        </Button>
      </div>
    </section>
  );
}
