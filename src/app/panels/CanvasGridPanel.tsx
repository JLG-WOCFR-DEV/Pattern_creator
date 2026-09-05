import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { Section } from '../components/Section.js';
import { NumberInput, SelectInput, CheckboxInput } from '../components/Inputs.js';
import { ColorSetSelector } from '../components/ColorSetSelector.js';
import { buttonStyles } from '../../styles/components.stylex';
import { getAllPalettes } from '../../palettes/palette-manager.js';
import type { GeneratorConfig } from '../../generator/types.js';
import type { AppMode } from '../workspace-types.js';
import type { ConfigHandlers } from './config-types.js';

interface CanvasGridPanelProps {
  config: GeneratorConfig;
  configRef: React.MutableRefObject<GeneratorConfig>;
  canvasPreset: string;
  setCanvasPreset: (v: string) => void;
  setMode: (m: AppMode) => void;
  handlers: ConfigHandlers;
  handleRandomSeed: () => void;
  showCanvasGrid?: boolean;
  showSeamGrid?: boolean;
  setShowSeamGrid?: (value: boolean) => void;
}

function createAxisItems(count: number, axis: 'column' | 'row') {
  return Array.from({ length: count }, (_, index) => ({
    id: `${axis}-${index + 1}`,
    index,
    label: `${axis === 'column' ? 'Col' : 'Row'} ${index + 1}`,
  }));
}

function gridCountsForCanvas(width: number, height: number, cellSize: number) {
  const fittedCellSize = Math.max(cellSize, width / 32, height / 20);
  return {
    cols: Math.min(32, Math.max(4, Math.round(width / fittedCellSize))),
    rows: Math.min(20, Math.max(4, Math.round(height / fittedCellSize))),
  };
}

const CANVAS_PRESETS: Record<
  string,
  { width: number; height: number; aspectRatio: '16:9' | '9:16' | '1:1' | 'custom' }
> = {
  thumbnail: { width: 640, height: 360, aspectRatio: '16:9' },
  '720p': { width: 1280, height: 720, aspectRatio: '16:9' },
  '1080p': { width: 1920, height: 1080, aspectRatio: '16:9' },
  '4k': { width: 3840, height: 2160, aspectRatio: '16:9' },
  square: { width: 1080, height: 1080, aspectRatio: '1:1' },
  story: { width: 1080, height: 1920, aspectRatio: '9:16' },
};

function CompactColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label style={{ fontSize: 12, color: 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 8 }}>
      {label}
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={{
          width: 32,
          height: 24,
          padding: 0,
          border: '1px solid var(--border)',
          borderRadius: 3,
          cursor: 'pointer',
        }}
      />
    </label>
  );
}

function CanvasControls({
  config,
  configRef,
  canvasPreset,
  setCanvasPreset,
  handlers,
  showSeamGrid,
  setShowSeamGrid,
}: Pick<
  CanvasGridPanelProps,
  'config' | 'configRef' | 'canvasPreset' | 'setCanvasPreset' | 'handlers' | 'showSeamGrid' | 'setShowSeamGrid'
>) {
  const { commitConfig, updateConfig } = handlers;
  const commitDimension = (axis: 'width' | 'height', value: number) => {
    setCanvasPreset('custom');
    const canvas = { ...configRef.current.canvas, [axis]: value, aspectRatio: 'custom' as const };
    const counts = gridCountsForCanvas(canvas.width, canvas.height, configRef.current.grid.cellSize);
    commitConfig({
      ...configRef.current,
      canvas,
      grid: { ...configRef.current.grid, ...counts, columnWidths: undefined, rowHeights: undefined },
    });
  };
  return (
    <Section title="Canvas" hint="Output dimensions and format presets">
      <CheckboxInput
        label="Seamless tile"
        value={config.seamless.enabled}
        onChange={(enabled) => updateConfig('seamless', { ...config.seamless, enabled })}
      />
      {config.seamless.enabled && (
        <>
          <SelectInput
            label="Edge mode"
            value={config.seamless.mode ?? 'gutter'}
            options={[
              { value: 'gutter', label: 'Gutter (quiet edges)' },
              { value: 'wrap', label: 'Wrap (dual-stamp edges)' },
            ]}
            onChange={(mode) => updateConfig('seamless', { ...config.seamless, mode: mode as 'gutter' | 'wrap' })}
          />
          <CheckboxInput
            label="Show 3×3 repeat preview"
            value={config.seamless.preview}
            onChange={(preview) => updateConfig('seamless', { ...config.seamless, preview })}
          />
          <CheckboxInput label="Show seam grid" value={showSeamGrid ?? false} onChange={(v) => setShowSeamGrid?.(v)} />
        </>
      )}
      <SelectInput
        label="Preset"
        value={canvasPreset}
        options={[
          { value: 'thumbnail', label: 'Thumbnail 640×360' },
          { value: '720p', label: 'HD 720p 1280×720' },
          { value: '1080p', label: 'Full HD 1080p 1920×1080' },
          { value: '4k', label: '4K 3840×2160' },
          { value: 'square', label: 'Square 1080×1080' },
          { value: 'story', label: 'Story 1080×1920' },
          { value: 'custom', label: 'Custom' },
        ]}
        onChange={(value) => {
          setCanvasPreset(value);
          const preset = CANVAS_PRESETS[value] ?? { ...config.canvas, aspectRatio: 'custom' as const };
          const counts = gridCountsForCanvas(preset.width, preset.height, configRef.current.grid.cellSize);
          commitConfig({
            ...configRef.current,
            canvas: { ...preset, background: configRef.current.canvas.background },
            grid: { ...configRef.current.grid, ...counts, columnWidths: undefined, rowHeights: undefined },
          });
        }}
      />
      <NumberInput
        label="Width"
        value={config.canvas.width}
        min={320}
        max={7680}
        step={10}
        onChange={(v) => commitDimension('width', v)}
      />
      <NumberInput
        label="Height"
        value={config.canvas.height}
        min={320}
        max={4320}
        step={10}
        onChange={(v) => commitDimension('height', v)}
      />
      <CompactColorInput
        label="Canvas background"
        value={config.canvas.background}
        onChange={(background) => updateConfig('canvas', { ...config.canvas, background })}
      />
    </Section>
  );
}

function AxisControls({
  axis,
  config,
  handlers,
}: {
  axis: 'column' | 'row';
  config: GeneratorConfig;
  handlers: ConfigHandlers;
}) {
  const count = axis === 'column' ? config.grid.cols : config.grid.rows;
  const values = axis === 'column' ? config.grid.columnWidths : config.grid.rowHeights;
  const key = axis === 'column' ? 'columnWidths' : 'rowHeights';
  return (
    <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
      <span style={{ fontSize: 12, color: 'var(--text-dim)', display: 'block', marginBottom: 4 }}>
        {axis === 'column' ? 'Column Widths' : 'Row Heights'}
      </span>
      {createAxisItems(count, axis).map((item) => (
        <NumberInput
          key={item.id}
          label={item.label}
          value={values?.[item.index] ?? config.grid.cellSize}
          min={20}
          max={400}
          step={10}
          onChange={(value) => {
            const next = [...(values ?? Array.from({ length: count }, () => config.grid.cellSize))];
            next[item.index] = value;
            handlers.updateGrid(key, next);
          }}
        />
      ))}
    </div>
  );
}

function GridControls({
  config,
  configRef,
  handlers,
}: Pick<CanvasGridPanelProps, 'config' | 'configRef' | 'handlers'>) {
  const { commitConfig, updateGrid } = handlers;
  return (
    <Section title="Grid" hint="Grid dimensions and cell size">
      <NumberInput
        label="Columns"
        value={config.grid.cols}
        min={4}
        max={32}
        step={1}
        onChange={(v) => updateGrid('cols', v)}
      />
      <NumberInput
        label="Rows"
        value={config.grid.rows}
        min={4}
        max={20}
        step={1}
        onChange={(v) => updateGrid('rows', v)}
      />
      <NumberInput
        label="Cell Size"
        value={config.grid.cellSize}
        min={40}
        max={200}
        step={10}
        onChange={(cellSize) => {
          const counts = gridCountsForCanvas(config.canvas.width, config.canvas.height, cellSize);
          commitConfig({
            ...configRef.current,
            grid: { ...configRef.current.grid, cellSize, ...counts, columnWidths: undefined, rowHeights: undefined },
          });
        }}
      />
      <CheckboxInput
        label="Uniform Grid"
        value={config.grid.uniformGrid}
        onChange={(uniformGrid) => {
          const columnWidths = uniformGrid
            ? undefined
            : Array.from({ length: config.grid.cols }, () => config.grid.cellSize);
          const rowHeights = uniformGrid
            ? undefined
            : Array.from({ length: config.grid.rows }, () => config.grid.cellSize);
          commitConfig({
            ...configRef.current,
            grid: { ...configRef.current.grid, uniformGrid, columnWidths, rowHeights },
          });
        }}
      />
      {!config.grid.uniformGrid && (
        <>
          <AxisControls axis="column" config={config} handlers={handlers} />
          <AxisControls axis="row" config={config} handlers={handlers} />
        </>
      )}
      <CheckboxInput label="Show Grid" value={config.grid.showGrid} onChange={(v) => updateGrid('showGrid', v)} />
      {config.grid.showGrid && (
        <>
          <NumberInput
            label="Grid Opacity"
            value={config.grid.gridOpacity}
            min={0}
            max={1}
            step={0.05}
            onChange={(v) => updateGrid('gridOpacity', v)}
          />
          <CompactColorInput
            label="Grid color"
            value={config.grid.gridColor}
            onChange={(v) => updateGrid('gridColor', v)}
          />
        </>
      )}
    </Section>
  );
}

export function CanvasGridPanel({
  config,
  configRef,
  canvasPreset,
  setCanvasPreset,
  setMode,
  handlers,
  handleRandomSeed,
  showCanvasGrid = true,
  showSeamGrid = false,
  setShowSeamGrid,
}: CanvasGridPanelProps) {
  return (
    <>
      <Section title="Seed" hint="Deterministic random seed — same seed = same pattern">
        <Button {...stylex.props(buttonStyles.seedBtn)} onClick={handleRandomSeed}>
          New Seed: {config.seed}
        </Button>
      </Section>
      <Section title="Color Set" hint="Click a palette to apply it, or use the cycle button">
        <ColorSetSelector
          value={config.paletteId}
          onChange={(v) => handlers.updateConfig('paletteId', v)}
          onEdit={() => setMode('palette-editor')}
        />
        <Button
          {...stylex.props(buttonStyles.seedBtn)}
          style={{ marginTop: 8 }}
          onClick={() => {
            const all = getAllPalettes();
            const index = all.findIndex((palette) => palette.id === config.paletteId);
            handlers.updateConfig('paletteId', all[(index + 1) % all.length]!.id);
          }}
          title="Cycle to next palette"
        >
          Cycle palette
        </Button>
      </Section>
      {showCanvasGrid && (
        <>
          <CanvasControls
            {...{ config, configRef, canvasPreset, setCanvasPreset, handlers, showSeamGrid, setShowSeamGrid }}
          />
          <GridControls config={config} configRef={configRef} handlers={handlers} />
        </>
      )}
    </>
  );
}
