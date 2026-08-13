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
  const { updateConfig, updateGrid, commitConfig } = handlers;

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
          onChange={(v) => updateConfig('paletteId', v)}
          onEdit={() => setMode('palette-editor')}
        />
        <Button
          {...stylex.props(buttonStyles.seedBtn)}
          style={{ marginTop: 8 }}
          onClick={() => {
            const all = getAllPalettes();
            const idx = all.findIndex((p) => p.id === config.paletteId);
            const next = all[(idx + 1) % all.length]!;
            updateConfig('paletteId', next.id);
          }}
          title="Cycle to next palette"
        >
          ↻ Cycle Palette
        </Button>
      </Section>

      {showCanvasGrid && (
        <>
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
                  onChange={(mode) =>
                    updateConfig('seamless', {
                      ...config.seamless,
                      mode: mode as 'gutter' | 'wrap',
                    })
                  }
                />
                <CheckboxInput
                  label="Show 3×3 repeat preview"
                  value={config.seamless.preview}
                  onChange={(preview) => updateConfig('seamless', { ...config.seamless, preview })}
                />
                <CheckboxInput
                  label="Show seam grid"
                  value={showSeamGrid}
                  onChange={(value) => setShowSeamGrid?.(value)}
                />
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
              onChange={(v) => {
                setCanvasPreset(v);
                const presets: Record<
                  string,
                  { width: number; height: number; aspectRatio: '16:9' | '9:16' | '1:1' | 'custom' }
                > = {
                  thumbnail: { width: 640, height: 360, aspectRatio: '16:9' },
                  '720p': { width: 1280, height: 720, aspectRatio: '16:9' },
                  '1080p': { width: 1920, height: 1080, aspectRatio: '16:9' },
                  '4k': { width: 3840, height: 2160, aspectRatio: '16:9' },
                  square: { width: 1080, height: 1080, aspectRatio: '1:1' },
                  story: { width: 1080, height: 1920, aspectRatio: '9:16' },
                  custom: { width: config.canvas.width, height: config.canvas.height, aspectRatio: 'custom' },
                };
                const preset = presets[v] ?? presets['custom']!;
                const newCols = Math.max(4, Math.round(preset.width / config.grid.cellSize));
                const newRows = Math.max(4, Math.round(preset.height / config.grid.cellSize));
                commitConfig({
                  ...configRef.current,
                  canvas: { ...preset, background: configRef.current.canvas.background },
                  grid: { ...configRef.current.grid, cols: newCols, rows: newRows },
                });
              }}
            />
            <NumberInput
              label="Width"
              value={config.canvas.width}
              min={320}
              max={7680}
              step={10}
              onChange={(v) => {
                setCanvasPreset('custom');
                updateConfig('canvas', { ...config.canvas, width: v, aspectRatio: 'custom' });
              }}
            />
            <NumberInput
              label="Height"
              value={config.canvas.height}
              min={320}
              max={4320}
              step={10}
              onChange={(v) => {
                setCanvasPreset('custom');
                updateConfig('canvas', { ...config.canvas, height: v, aspectRatio: 'custom' });
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label
                style={{
                  fontSize: 12,
                  color: 'var(--text-dim)',
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                Background
                <input
                  type="color"
                  aria-label="Canvas background"
                  value={config.canvas.background}
                  onChange={(e) => updateConfig('canvas', { ...config.canvas, background: e.target.value })}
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
            </div>
          </Section>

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
              onChange={(v) => updateGrid('cellSize', v)}
            />
            <CheckboxInput
              label="Uniform Grid"
              value={config.grid.uniformGrid}
              onChange={(v) => {
                if (v) {
                  updateGrid('uniformGrid', true);
                  updateGrid('columnWidths', undefined);
                  updateGrid('rowHeights', undefined);
                } else {
                  const cw = Array.from({ length: config.grid.cols }, () => config.grid.cellSize);
                  const rh = Array.from({ length: config.grid.rows }, () => config.grid.cellSize);
                  updateGrid('uniformGrid', false);
                  updateGrid('columnWidths', cw);
                  updateGrid('rowHeights', rh);
                }
              }}
            />
            {!config.grid.uniformGrid && (
              <>
                <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-dim)', display: 'block', marginBottom: 4 }}>
                    Column Widths
                  </span>
                  {createAxisItems(config.grid.cols, 'column').map((item) => (
                    <NumberInput
                      key={item.id}
                      label={item.label}
                      value={config.grid.columnWidths?.[item.index] ?? config.grid.cellSize}
                      min={20}
                      max={400}
                      step={10}
                      onChange={(v) => {
                        const cw = [
                          ...(config.grid.columnWidths ??
                            Array.from({ length: config.grid.cols }, () => config.grid.cellSize)),
                        ];
                        cw[item.index] = v;
                        updateGrid('columnWidths', cw);
                      }}
                    />
                  ))}
                </div>
                <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-dim)', display: 'block', marginBottom: 4 }}>
                    Row Heights
                  </span>
                  {createAxisItems(config.grid.rows, 'row').map((item) => (
                    <NumberInput
                      key={item.id}
                      label={item.label}
                      value={config.grid.rowHeights?.[item.index] ?? config.grid.cellSize}
                      min={20}
                      max={400}
                      step={10}
                      onChange={(v) => {
                        const rh = [
                          ...(config.grid.rowHeights ??
                            Array.from({ length: config.grid.rows }, () => config.grid.cellSize)),
                        ];
                        rh[item.index] = v;
                        updateGrid('rowHeights', rh);
                      }}
                    />
                  ))}
                </div>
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label
                    style={{
                      fontSize: 12,
                      color: 'var(--text-dim)',
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    Grid Color
                    <input
                      type="color"
                      aria-label="Grid color"
                      value={config.grid.gridColor}
                      onChange={(e) => updateGrid('gridColor', e.target.value)}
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
                </div>
              </>
            )}
          </Section>
        </>
      )}
    </>
  );
}
