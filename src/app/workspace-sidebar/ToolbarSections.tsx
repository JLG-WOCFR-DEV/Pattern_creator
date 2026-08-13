import { Button } from '@base-ui/react/button';
import { Menu } from '@base-ui/react/menu';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles, menuStyles, scrubberStyles, toolbarStyles } from '../../styles/components.stylex';
import type { WorkspaceSidebarProps } from './types.js';

export function CommandToolbar({ onOpenCatalog, onOpenGallery }: WorkspaceSidebarProps) {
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

export function PlaybackControls({ animationProgress, onScrubProgress, playback }: WorkspaceSidebarProps) {
  const scrubberProps = appendClassName(stylex.props(scrubberStyles.input), 'scrubber');

  return (
    <section aria-labelledby="preview-controls-title" {...stylex.props(toolbarStyles.section)}>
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
        <input
          type="range"
          aria-label="Animation progress"
          min={0}
          max={1}
          step={0.001}
          value={animationProgress}
          aria-valuetext={`${Math.round(animationProgress * 100)}%`}
          onChange={(event) => onScrubProgress(Number(event.target.value))}
          {...scrubberProps}
        />
        <span {...stylex.props(scrubberStyles.value)}>{Math.round(animationProgress * 100)}%</span>
      </div>
    </section>
  );
}

export function ExportToolbar({
  config,
  flush,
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
}: WorkspaceSidebarProps & { flush?: boolean }) {
  return (
    <section
      aria-labelledby="export-section-title"
      {...stylex.props(toolbarStyles.section, flush && toolbarStyles.flushSection)}
    >
      <span id="export-section-title" {...stylex.props(toolbarStyles.sectionTitle, flush && toolbarStyles.flushTitle)}>
        Export
      </span>
      <div {...stylex.props(toolbarStyles.toolbar, flush && toolbarStyles.flushToolbar)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.primary, flush && toolbarStyles.flushAction)}
          onClick={onExportSvg}
          title="E"
        >
          Export SVG
        </Button>
        <Button {...stylex.props(buttonStyles.base, flush && toolbarStyles.flushAction)} onClick={onCopySvg}>
          Copy SVG
        </Button>
        <Button {...stylex.props(buttonStyles.base, flush && toolbarStyles.flushAction)} onClick={onExportPng}>
          PNG
        </Button>
        <Menu.Root>
          <Menu.Trigger {...stylex.props(buttonStyles.base, flush && toolbarStyles.flushAction)}>
            More formats
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="bottom" align="start" sideOffset={6}>
              <Menu.Popup {...stylex.props(menuStyles.popup)}>
                {hasAnimatedExport && (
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
                    <Menu.Item {...stylex.props(menuStyles.item)} onClick={onExportWebP}>
                      WebP tile
                    </Menu.Item>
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
}

function appendClassName(props: ReturnType<typeof stylex.props>, className: string): ReturnType<typeof stylex.props> {
  return { ...props, className: `${props.className ?? ''} ${className}`.trim() };
}
