import { memo } from 'react';
import { Button } from '@base-ui/react/button';
import { Menu } from '@base-ui/react/menu';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles, menuStyles, scrubberStyles, toolbarStyles } from '../../styles/components.stylex';
import { PlaybackSlider } from '../components/PlaybackSlider.js';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { findMatchingUsagePresetId, getUsagePreset } from '../usage-presets.js';
import { useWorkspaceConfig, useWorkspaceExports, useWorkspacePlayback } from './workspace-contexts.js';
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
          Saved
        </Button>
      </div>
    </section>
  );
}

export function PlaybackControls() {
  const { animationProgress, onScrubProgress, playback } = useWorkspacePlayback();
  return (
    <section
      id="create-step-preview"
      aria-labelledby="preview-controls-title"
      {...stylex.props(toolbarStyles.section, workspaceStyles.createStepAnchor)}
    >
      <span id="preview-controls-title" {...stylex.props(toolbarStyles.sectionTitle)}>
        Preview
      </span>
      <div {...stylex.props(toolbarStyles.toolbar)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.ghost, playback.isPlaying && buttonStyles.active)}
          aria-pressed={playback.isPlaying}
          onClick={playback.onPlay}
          title="Space"
        >
          {playback.isPlaying ? 'Pause' : 'Play'}
        </Button>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.ghost, playback.isRepeating && buttonStyles.active)}
          aria-pressed={playback.isRepeating}
          onClick={playback.onRepeat}
        >
          Repeat
        </Button>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.ghost, playback.isSlideshow && buttonStyles.active)}
          aria-pressed={playback.isSlideshow}
          onClick={playback.onSlideshow}
        >
          {playback.isSlideshow ? 'Stop slideshow' : 'Slideshow'}
        </Button>
      </div>
      <div {...stylex.props(scrubberStyles.row)}>
        <PlaybackSlider value={animationProgress} onChange={onScrubProgress} ariaLabel="Animation progress" />
        <span {...stylex.props(scrubberStyles.value)}>{Math.round(animationProgress * 100)}%</span>
      </div>
    </section>
  );
}

export const ExportToolbar = memo(function ExportToolbar({ flush }: { flush?: boolean }) {
  const { config } = useWorkspaceConfig();
  const {
    hasAnimatedExport,
    onCopyCss,
    onCopySvg,
    onExportCss,
    onExportAnimatedSvg,
    onExportJson,
    onExportPdf,
    onExportPng,
    onExportSvg,
    onExportWebM,
    onExportWebP,
    onShare,
  } = useWorkspaceExports();
  const presetId = findMatchingUsagePresetId(config);
  const recommended = presetId ? getUsagePreset(presetId).export.recommendedFormat : 'svg';
  const primary =
    recommended === 'png'
      ? { id: 'png' as const, label: 'Export PNG', run: onExportPng }
      : recommended === 'webp' && config.seamless.enabled
        ? { id: 'webp' as const, label: 'Export WebP', run: onExportWebP }
        : recommended === 'animated-svg' && hasAnimatedExport
          ? { id: 'animated-svg' as const, label: 'Animated SVG', run: onExportAnimatedSvg }
          : { id: 'svg' as const, label: 'Export SVG', run: onExportSvg };
  return (
    <section
      id="create-step-export"
      aria-labelledby="export-section-title"
      {...stylex.props(toolbarStyles.section, flush && toolbarStyles.flushSection, workspaceStyles.createStepAnchor)}
    >
      <span id="export-section-title" {...stylex.props(toolbarStyles.sectionTitle, flush && toolbarStyles.flushTitle)}>
        Export
      </span>
      <div {...stylex.props(toolbarStyles.toolbar, flush && toolbarStyles.flushToolbar)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.primary, flush && toolbarStyles.flushAction)}
          onClick={primary.run}
          title={primary.id === 'svg' ? 'E' : undefined}
        >
          {primary.label}
        </Button>
        {primary.id !== 'svg' && (
          <Button {...stylex.props(buttonStyles.base, flush && toolbarStyles.flushAction)} onClick={onExportSvg}>
            Export SVG
          </Button>
        )}
        <Button {...stylex.props(buttonStyles.base, flush && toolbarStyles.flushAction)} onClick={onCopySvg}>
          Copy SVG
        </Button>
        {primary.id !== 'png' && (
          <Button {...stylex.props(buttonStyles.base, flush && toolbarStyles.flushAction)} onClick={onExportPng}>
            PNG
          </Button>
        )}
        <Menu.Root>
          <Menu.Trigger {...stylex.props(buttonStyles.base, flush && toolbarStyles.flushAction)}>
            More formats
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="bottom" align="start" sideOffset={6}>
              <Menu.Popup {...stylex.props(menuStyles.popup)}>
                {hasAnimatedExport && primary.id !== 'animated-svg' && (
                  <>
                    <Menu.Item {...stylex.props(menuStyles.item)} onClick={onExportAnimatedSvg}>
                      Animated SVG
                    </Menu.Item>
                    <Menu.Item {...stylex.props(menuStyles.item)} onClick={onExportWebM}>
                      WebM video
                    </Menu.Item>
                  </>
                )}
                {config.seamless.enabled && (
                  <>
                    <Menu.Item {...stylex.props(menuStyles.item)} onClick={onCopyCss}>
                      Copy CSS
                    </Menu.Item>
                    <Menu.Item {...stylex.props(menuStyles.item)} onClick={onExportCss}>
                      CSS file
                    </Menu.Item>
                    {primary.id !== 'webp' && (
                      <Menu.Item {...stylex.props(menuStyles.item)} onClick={onExportWebP}>
                        WebP tile
                      </Menu.Item>
                    )}
                  </>
                )}
                <Menu.Item {...stylex.props(menuStyles.item)} onClick={onExportPdf}>
                  PDF
                </Menu.Item>
                <Menu.Item {...stylex.props(menuStyles.item)} onClick={onExportJson}>
                  JSON
                </Menu.Item>
                <Menu.Item {...stylex.props(menuStyles.item)} onClick={onShare}>
                  Copy link
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    </section>
  );
});
