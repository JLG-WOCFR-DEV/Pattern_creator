import { useEffect, useRef, useState } from 'react';
import { Button } from '@base-ui/react/button';
import { Popover } from '@base-ui/react/popover';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig } from '../generator/types.js';
import { getCanvasSize, fitGridToCanvas } from '../generator/grid.js';
import { getAnimationExportDurationMs } from '../renderers/animation/animated-svg.js';
import { formatVideoDuration, pixelMp4DurationError } from '../renderers/animation/mp4-capabilities.js';
import {
  availableFormat,
  currentFormatSupport,
  probeFormatSupport,
  unsupportedFormatHints,
  type FormatSupport,
} from '../export/format-support.js';
import { hasPixelSequence } from '../renderers/motion/pixel-sequence.js';
import { getBrandPreviewLogo } from '../brand-kit/preview-logo.js';
import { buttonStyles, inputStyles } from '../styles/components.stylex';
import { studioStyles } from '../styles/studio.stylex';
import { lightTheme } from '../styles/theme.stylex';
import type { useExportActions } from './hooks/useExportActions.js';
import { findMatchingUsagePresetId, getUsagePreset } from './usage-presets.js';

type ExportActions = ReturnType<typeof useExportActions>;
export type ExportFormat = 'svg' | 'png' | 'webp' | 'animated-svg' | 'webm' | 'mp4' | 'pdf' | 'project' | 'css';
type Props = {
  config: GeneratorConfig;
  actions: ExportActions;
  onGenerate: () => void;
  onSave: () => Promise<void>;
  onOpenSaved: () => void;
  exportOpen: boolean;
  /** Format to show when the popover opens from a shortcut (the Motion transport). */
  exportFormat?: ExportFormat | null;
  setExportOpen: (open: boolean) => void;
  theme: 'light' | 'dark';
};

function exportBusyMessage(format: ExportFormat): string {
  if (format === 'webm') return 'Recording video — keep this tab active…';
  if (format === 'mp4') return 'Rendering 1080p MP4 at 30 fps…';
  return 'Preparing download…';
}

function exportUnavailable(
  format: ExportFormat,
  config: GeneratorConfig,
  actions: ExportActions,
  support: FormatSupport,
  mp4Refusal: string | null,
): boolean {
  if ((format === 'animated-svg' || format === 'webm' || format === 'mp4') && !actions.hasAnimatedExport) return true;
  if (format === 'webp') return !support.webp;
  if (format === 'webm') return !support.webm;
  if (format === 'mp4') return !support.mp4 || mp4Refusal !== null;
  return format === 'css' && !config.seamless.enabled;
}

async function performExport(
  format: ExportFormat,
  actions: ExportActions,
  scale: number,
  includeLogo: boolean,
): Promise<void> {
  const exports: Record<ExportFormat, () => void | Promise<void>> = {
    png: () => actions.handleExportPng(scale),
    webp: () => actions.handleExportWebP(scale),
    svg: actions.handleExportSvg,
    'animated-svg': actions.handleExportAnimatedSvg,
    webm: actions.handleExportWebM,
    mp4: actions.handleExportMp4,
    pdf: actions.handleExportPdf,
    project: () => actions.handleExportJson(includeLogo),
    css: actions.handleExportCss,
  };
  await exports[format]();
}

export function StudioActions({
  config,
  actions,
  onGenerate,
  onSave,
  onOpenSaved,
  exportOpen,
  exportFormat,
  setExportOpen,
  theme,
}: Props) {
  const [saving, setSaving] = useState(false);
  return (
    <div {...stylex.props(studioStyles.actions)}>
      <span {...stylex.props(studioStyles.label)}>Your creation</span>
      <nav aria-label="Creation actions" {...stylex.props(studioStyles.group)}>
        <Button {...stylex.props(buttonStyles.base, studioStyles.action)} onClick={onGenerate}>
          Generate
        </Button>
        <Button
          {...stylex.props(buttonStyles.base, studioStyles.action)}
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await onSave();
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button {...stylex.props(buttonStyles.base, studioStyles.action)} onClick={onOpenSaved}>
          Saved
        </Button>
        <Popover.Root open={exportOpen} onOpenChange={setExportOpen}>
          <Popover.Trigger {...stylex.props(buttonStyles.base, buttonStyles.primary, studioStyles.action)}>
            Export
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner side="bottom" align="end" sideOffset={10} {...stylex.props(studioStyles.positioner)}>
              <Popover.Popup {...stylex.props(studioStyles.popup, theme === 'light' && lightTheme)}>
                <div {...stylex.props(studioStyles.group)}>
                  <Popover.Title {...stylex.props(studioStyles.title)}>Export creation</Popover.Title>
                  <Popover.Close {...stylex.props(buttonStyles.base)}>Close</Popover.Close>
                </div>
                <ExportSettings config={config} actions={actions} requestedFormat={exportFormat ?? null} />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </nav>
    </div>
  );
}

/** Starts from what is known at once, then corrects MP4 when the browser has answered. */
function useFormatSupport(): FormatSupport {
  const [support, setSupport] = useState(currentFormatSupport);
  useEffect(() => {
    let mounted = true;
    void probeFormatSupport().then((answer) => {
      if (mounted) setSupport(answer);
    });
    return () => {
      mounted = false;
    };
  }, []);
  return support;
}

function ExportSettings({
  config,
  actions,
  requestedFormat,
}: {
  config: GeneratorConfig;
  actions: ExportActions;
  requestedFormat: ExportFormat | null;
}) {
  const preset = findMatchingUsagePresetId(config);
  const recommended = preset ? getUsagePreset(preset).export.recommendedFormat : 'svg';
  const support = useFormatSupport();
  const [selected, setFormat] = useState<ExportFormat>(
    (actions.videoExport?.status === 'running' ? actions.videoExport.format : null) ??
      requestedFormat ??
      actions.rasterExport?.format ??
      actions.videoExport?.format ??
      (recommended === 'json' ? 'project' : recommended),
  );
  // A look may recommend a format this browser cannot produce.
  const format: ExportFormat = availableFormat(selected, support);
  const [scale, setScale] = useState(actions.rasterExport?.scale ?? 1);
  const [includeLogo, setIncludeLogo] = useState(false);
  const [staticBusy, setBusy] = useState('');
  const video = actions.videoExport;
  const image = actions.rasterExport;
  const imageRunning = image?.status === 'running';
  const imageResult = image?.format === format ? image : null;
  const videoResult = video?.format === format ? video : null;
  const busy = imageRunning
    ? `${{ preparing: 'Preparing', rendering: 'Rendering', encoding: 'Encoding', downloading: 'Downloading' }[image.phase]} ${image.format.toUpperCase()}…`
    : video?.status === 'running'
      ? `${video.phase === 'preparing' ? 'Preparing' : video.phase === 'rendering' ? 'Rendering' : 'Finalizing'} ${video.format.toUpperCase()}…`
      : staticBusy;
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const raster = format === 'png' || format === 'webp';
  const size = getCanvasSize(fitGridToCanvas(config.grid, config.canvas));
  const width = Math.round(size.width * (raster ? scale : 1));
  const height = Math.round(size.height * (raster ? scale : 1));
  const videoDurationMs = getAnimationExportDurationMs(config);
  const mp4Refusal = hasPixelSequence(config.pixelMotion) ? pixelMp4DurationError(videoDurationMs) : null;
  const unavailable = exportUnavailable(format, config, actions, support, mp4Refusal);
  const download = async () => {
    setError('');
    if (format === 'mp4' || format === 'webm' || format === 'png' || format === 'webp') {
      await performExport(format, actions, scale, includeLogo);
      return;
    }
    setBusy(exportBusyMessage(format));
    try {
      await performExport(format, actions, scale, includeLogo);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Export failed. Try again.');
    } finally {
      setBusy('');
    }
  };
  return (
    <>
      <label {...stylex.props(studioStyles.field)}>
        Format
        <select
          aria-label="Format"
          value={format}
          onChange={(event) => setFormat(event.target.value as ExportFormat)}
          disabled={Boolean(busy)}
          {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
        >
          <option value="svg">SVG — vector</option>
          <option value="png">PNG — image</option>
          <option value="webp" disabled={!support.webp}>
            WebP — image
          </option>
          <option value="animated-svg" disabled={!actions.hasAnimatedExport}>
            Animated SVG
          </option>
          <option value="webm" disabled={!actions.hasAnimatedExport || !support.webm}>
            WebM — video
          </option>
          <option value="mp4" disabled={!actions.hasAnimatedExport || !support.mp4}>
            MP4 — {hasPixelSequence(config.pixelMotion) ? 'pixel motion' : 'video'} · 1080p · 30 fps
          </option>
          <option value="pdf">PDF — print</option>
          <option value="project">Project file — editable</option>
          {config.seamless.enabled && <option value="css">CSS — repeating background</option>}
        </select>
      </label>
      {unsupportedFormatHints(support).map((hint) => (
        <p key={hint} {...stylex.props(studioStyles.hint)}>
          {hint}
        </p>
      ))}
      {raster && (
        <label {...stylex.props(studioStyles.field)}>
          Scale
          <select
            aria-label="Scale"
            value={scale}
            onChange={(event) => setScale(Number(event.target.value))}
            disabled={Boolean(busy)}
            {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
          >
            <option value={1}>1× — original size</option>
            <option value={2}>2× — double size</option>
          </select>
        </label>
      )}
      <p {...stylex.props(studioStyles.hint)}>
        {format === 'project'
          ? 'Includes settings, palette and imported motifs. Open this file to continue editing.'
          : format === 'mp4'
            ? `1920 × 1080 px · 30 fps · H.264 · ${formatVideoDuration(videoDurationMs)}`
            : `${width} × ${height} px${format === 'svg' || format === 'animated-svg' ? ' · scalable vector' : ''}`}
      </p>
      {format === 'project' && getBrandPreviewLogo() && (
        <label {...stylex.props(studioStyles.check)}>
          <input type="checkbox" checked={includeLogo} onChange={(event) => setIncludeLogo(event.target.checked)} />
          Include the preview logo
        </label>
      )}
      {unavailable && (
        <p {...stylex.props(studioStyles.hint)}>
          {format === 'mp4' && mp4Refusal
            ? mp4Refusal
            : 'This creation has no motion yet. Choose an entrance or a loop in Motion to export it.'}
        </p>
      )}
      {busy && (
        <div role="status" aria-live="polite">
          <p {...stylex.props(studioStyles.hint)}>{busy}</p>
          <progress
            aria-label={imageRunning ? 'Image export progress' : 'Video export progress'}
            max={1}
            value={!imageRunning && video?.status === 'running' ? video.progress : undefined}
            {...stylex.props(studioStyles.progress)}
          />
          {imageRunning && (
            <Button {...stylex.props(buttonStyles.base)} onClick={actions.cancelRasterExport}>
              Cancel
            </Button>
          )}
          {!imageRunning && video?.status === 'running' && (
            <>
              <div {...stylex.props(studioStyles.videoProgressRow)}>
                <span {...stylex.props(studioStyles.videoPercentage)}>{Math.floor(video.progress * 100)}%</span>
                <Button {...stylex.props(buttonStyles.base)} onClick={actions.cancelVideoExport}>
                  Cancel
                </Button>
              </div>
            </>
          )}
        </div>
      )}
      {videoResult?.status === 'cancelled' && <p role="status">Video export cancelled.</p>}
      {videoResult?.status === 'completed' && <p role="status">Video exported · 100%</p>}
      {imageResult?.status === 'cancelled' && <p role="status">Image export cancelled.</p>}
      {imageResult?.status === 'completed' && <p role="status">Image exported.</p>}
      {(error || imageResult?.error || videoResult?.error) && (
        <p role="alert">{error || imageResult?.error?.message || videoResult?.error}</p>
      )}
      <Button
        {...stylex.props(buttonStyles.base, buttonStyles.primary, studioStyles.action)}
        disabled={Boolean(busy) || unavailable}
        onClick={download}
      >
        Download {format === 'project' ? 'project' : format === 'animated-svg' ? 'animated SVG' : format.toUpperCase()}
      </Button>
      <div {...stylex.props(studioStyles.divider)}>
        <div {...stylex.props(studioStyles.group)}>
          <Button {...stylex.props(buttonStyles.base)} onClick={actions.handleCopySvg}>
            Copy SVG
          </Button>
          <Button {...stylex.props(buttonStyles.base)} onClick={actions.handleShare}>
            Copy link
          </Button>
          {config.seamless.enabled && (
            <Button {...stylex.props(buttonStyles.base)} onClick={actions.handleCopyCss}>
              Copy CSS
            </Button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            void actions.handleImportProject(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <Button {...stylex.props(buttonStyles.base)} onClick={() => fileRef.current?.click()}>
          Open project file…
        </Button>
      </div>
    </>
  );
}
