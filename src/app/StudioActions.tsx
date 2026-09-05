import { useRef, useState } from 'react';
import { Button } from '@base-ui/react/button';
import { Popover } from '@base-ui/react/popover';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig } from '../generator/types.js';
import { getCanvasSize, fitGridToCanvas } from '../generator/grid.js';
import { canExportWebM } from '../renderers/animation/webm.js';
import { getBrandPreviewLogo } from '../brand-kit/preview-logo.js';
import { buttonStyles, inputStyles } from '../styles/components.stylex';
import { studioStyles } from '../styles/studio.stylex';
import { lightTheme } from '../styles/theme.stylex';
import type { useExportActions } from './hooks/useExportActions.js';
import { findMatchingUsagePresetId, getUsagePreset } from './usage-presets.js';

type ExportActions = ReturnType<typeof useExportActions>;
type Props = {
  config: GeneratorConfig;
  actions: ExportActions;
  onGenerate: () => void;
  onSave: () => Promise<void>;
  onOpenSaved: () => void;
  exportOpen: boolean;
  setExportOpen: (open: boolean) => void;
  theme: 'light' | 'dark';
};

export function StudioActions({
  config,
  actions,
  onGenerate,
  onSave,
  onOpenSaved,
  exportOpen,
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
                <ExportSettings config={config} actions={actions} />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </nav>
    </div>
  );
}

function ExportSettings({ config, actions }: { config: GeneratorConfig; actions: ExportActions }) {
  const preset = findMatchingUsagePresetId(config);
  const recommended = preset ? getUsagePreset(preset).export.recommendedFormat : 'svg';
  const [format, setFormat] = useState<string>(recommended === 'json' ? 'project' : recommended);
  const [scale, setScale] = useState(1);
  const [includeLogo, setIncludeLogo] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const raster = format === 'png' || format === 'webp';
  const size = getCanvasSize(fitGridToCanvas(config.grid, config.canvas));
  const width = Math.round(size.width * (raster ? scale : 1));
  const height = Math.round(size.height * (raster ? scale : 1));
  const videoAvailable = canExportWebM();
  const unavailable =
    ((format === 'animated-svg' || format === 'webm') && !actions.hasAnimatedExport) ||
    (format === 'webm' && !videoAvailable) ||
    (format === 'css' && !config.seamless.enabled);
  const download = async () => {
    setError('');
    setBusy(format === 'webm' ? 'Recording video — keep this tab active…' : 'Preparing download…');
    try {
      if (format === 'png') await actions.handleExportPng(scale);
      else if (format === 'webp') await actions.handleExportWebP(scale);
      else if (format === 'svg') await actions.handleExportSvg();
      else if (format === 'animated-svg') await actions.handleExportAnimatedSvg();
      else if (format === 'webm') await actions.handleExportWebM();
      else if (format === 'pdf') await actions.handleExportPdf();
      else if (format === 'project') actions.handleExportJson(includeLogo);
      else if (format === 'css') actions.handleExportCss();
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
          onChange={(event) => setFormat(event.target.value)}
          disabled={Boolean(busy)}
          {...stylex.props(inputStyles.textInput)}
        >
          <option value="svg">SVG — vector</option>
          <option value="png">PNG — image</option>
          <option value="webp">WebP — image</option>
          <option value="animated-svg" disabled={!actions.hasAnimatedExport}>
            Animated SVG
          </option>
          <option value="webm" disabled={!actions.hasAnimatedExport || !videoAvailable}>
            WebM — video
          </option>
          <option value="pdf">PDF — print</option>
          <option value="project">Project file — editable</option>
          {config.seamless.enabled && <option value="css">CSS — repeating background</option>}
        </select>
      </label>
      {raster && (
        <label {...stylex.props(studioStyles.field)}>
          Scale
          <select
            aria-label="Scale"
            value={scale}
            onChange={(event) => setScale(Number(event.target.value))}
            disabled={Boolean(busy)}
            {...stylex.props(inputStyles.textInput)}
          >
            <option value={1}>1× — original size</option>
            <option value={2}>2× — double size</option>
          </select>
        </label>
      )}
      <p {...stylex.props(studioStyles.hint)}>
        {format === 'project'
          ? 'Includes settings, palette and imported motifs. Open this file to continue editing.'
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
          Enable motion to export animation. WebM also requires browser video recording support.
        </p>
      )}
      {busy && (
        <div role="status" aria-live="polite">
          <p {...stylex.props(studioStyles.hint)}>{busy}</p>
          <progress aria-label={busy} {...stylex.props(studioStyles.progress)} />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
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
