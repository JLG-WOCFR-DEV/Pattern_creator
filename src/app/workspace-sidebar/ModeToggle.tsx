import { Button } from '@base-ui/react/button';
import { useLayoutEffect, useRef } from 'react';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles, modeToggleStyles } from '../../styles/components.stylex';
import { CreatePath, WorkspaceCrumb } from './JourneyTrail.js';
import { useWorkspaceConfig } from './workspace-contexts.js';
import { studioStyles } from '../../styles/studio.stylex';
import type { WorkspaceSidebarProps } from './types.js';

const MODES = ['live', 'motion', 'asset-generator', 'palette-editor', 'brand-kit'] as const;

function modeLabel(mode: (typeof MODES)[number]) {
  if (mode === 'live') return 'Create';
  if (mode === 'motion') return 'Motion';
  if (mode === 'asset-generator') return 'Assets';
  if (mode === 'palette-editor') return 'Palettes';
  return 'Brand';
}

export function ModeToggle({
  compareOpen,
  mode,
  setMode,
  setTheme,
  theme,
}: Pick<WorkspaceSidebarProps, 'compareOpen' | 'mode' | 'setMode' | 'setTheme' | 'theme'>) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  const onCreate = mode === 'live' && !compareOpen;
  const { previewSvg } = useWorkspaceConfig();
  const headerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const sidebar = header.closest<HTMLElement>('.sidebar');
    const update = () =>
      sidebar?.style.setProperty('--create-header-height', `${header.getBoundingClientRect().height + 16}px`);
    const observer = new ResizeObserver(update);
    observer.observe(header);
    update();
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={headerRef} {...stylex.props(modeToggleStyles.container)}>
      <div {...stylex.props(modeToggleStyles.header)}>
        <div {...stylex.props(modeToggleStyles.identity)}>
          <span {...stylex.props(modeToggleStyles.productName)}>Pattern Creator</span>
          <span {...stylex.props(modeToggleStyles.productHint)}>Generative SVG studio</span>
        </div>
        <Button
          {...stylex.props(buttonStyles.themeToggle)}
          onClick={() => setTheme(nextTheme)}
          title={`Switch to ${nextTheme} theme`}
          aria-label={`Switch to ${nextTheme} theme`}
        >
          <ThemeIcon theme={theme} />
        </Button>
      </div>
      {onCreate ? (
        <CreatePath />
      ) : (
        <WorkspaceCrumb compareOpen={compareOpen} mode={mode} onCreate={() => setMode('live')} />
      )}
      <nav {...stylex.props(modeToggleStyles.tabs)} aria-label="Workspace mode">
        {MODES.map((itemMode) => (
          <Button
            key={itemMode}
            {...stylex.props(buttonStyles.modeButton, mode === itemMode && buttonStyles.modeButtonActive)}
            onClick={() => setMode(itemMode)}
            aria-current={mode === itemMode ? 'page' : undefined}
          >
            {modeLabel(itemMode)}
          </Button>
        ))}
      </nav>
      {onCreate && (
        <img
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewSvg)}`}
          alt="Current creation preview"
          {...stylex.props(studioStyles.mobileMini)}
        />
      )}
    </div>
  );
}

/** Shows the *current* theme metaphor; click switches to the opposite. */
function ThemeIcon({ theme }: { theme: 'dark' | 'light' }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {theme === 'light' ? (
        // Sun: currently light — click for dark
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </>
      ) : (
        // Moon: currently dark — click for light
        <path d="M21 14.5A8.5 8.5 0 0 1 9.5 3 7 7 0 1 0 21 14.5z" />
      )}
    </svg>
  );
}
