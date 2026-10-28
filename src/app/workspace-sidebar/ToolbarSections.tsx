import { getPixelSequenceDuration } from '../../renderers/motion/pixel-sequence.js';
import { memo } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles, scrubberStyles, toolbarStyles } from '../../styles/components.stylex';
import { PlaybackSlider } from '../components/PlaybackSlider.js';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { useWorkspaceExports, useWorkspacePlayback, useWorkspaceConfig } from './workspace-contexts.js';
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

export function PlaybackControls() {
  const { animationProgress, onScrubProgress, playback } = useWorkspacePlayback();
  const { config } = useWorkspaceConfig();
  const pixel = config.pixelMotion.enabled && config.pixelMotion.groups.length > 0;
  const seconds = getPixelSequenceDuration(config.pixelMotion) / 1000;
  return (
    <section
      id="create-step-preview"
      aria-labelledby="preview-controls-title"
      {...stylex.props(toolbarStyles.section, workspaceStyles.createStepAnchor)}
    >
      <span id="preview-controls-title" {...stylex.props(toolbarStyles.sectionTitle)}>
        {pixel ? 'Sequence preview' : 'Entrance preview'}
      </span>
      <div {...stylex.props(toolbarStyles.toolbar)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.ghost, playback.isPlaying && buttonStyles.active)}
          aria-pressed={playback.isPlaying}
          onClick={playback.onPlay}
          title="Space"
        >
          {playback.isPlaying
            ? pixel
              ? 'Pause sequence'
              : 'Pause entrance'
            : pixel
              ? 'Play sequence'
              : 'Play entrance'}
        </Button>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.ghost, playback.isRepeating && buttonStyles.active)}
          aria-pressed={playback.isRepeating}
          onClick={playback.onRepeat}
        >
          {pixel ? 'Repeat sequence' : 'Repeat entrance'}
        </Button>
        {!pixel && (
          <details>
            <summary>Automatic variants</summary>
            <Button
              {...stylex.props(buttonStyles.base, buttonStyles.ghost, playback.isSlideshow && buttonStyles.active)}
              aria-pressed={playback.isSlideshow}
              onClick={playback.onSlideshow}
            >
              {playback.isSlideshow ? 'Stop slideshow' : 'Slideshow'}
            </Button>
          </details>
        )}
      </div>
      <div {...stylex.props(scrubberStyles.row)}>
        <PlaybackSlider
          value={animationProgress}
          onChange={onScrubProgress}
          ariaLabel={pixel ? 'Sequence progress' : 'Animation progress'}
        />
        <span {...stylex.props(scrubberStyles.value)}>
          {pixel
            ? `${(animationProgress * seconds).toFixed(1)} / ${seconds.toFixed(1)} s`
            : `${Math.round(animationProgress * 100)}%`}
        </span>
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
