import { Section } from '../components/Section.js';
import { NumberInput, TextInput, SelectInput, CheckboxInput } from '../components/Inputs.js';
import { FONT_OPTIONS, COLOR_ROLE_OPTIONS } from './config-types.js';
import type { GeneratorConfig, ColorRole } from '../../generator/types.js';
import type { ConfigHandlers } from './config-types.js';

interface TextPanelProps {
  config: GeneratorConfig;
  handlers: ConfigHandlers;
}

export function TextPanel({ config, handlers }: TextPanelProps) {
  const { updateText } = handlers;

  return (
    <Section title="Text">
      <CheckboxInput label="Enabled" value={config.text.enabled} onChange={(v) => updateText('enabled', v)} />
      {config.text.enabled && (
        <>
          <TextInput label="Text" value={config.text.value} onChange={(v) => updateText('value', v)} />
          <SelectInput
            label="Font"
            value={config.text.fontFamily}
            options={FONT_OPTIONS.map((f) => ({ value: f.value, label: f.label }))}
            onChange={(v) => updateText('fontFamily', v)}
          />
          <SelectInput
            label="Align"
            value={config.text.align}
            options={[
              { value: 'left', label: 'Left' },
              { value: 'center', label: 'Center' },
              { value: 'right', label: 'Right' },
            ]}
            onChange={(v) => updateText('align', v)}
          />
          <SelectInput
            label="Vertical Align"
            value={config.text.valign}
            options={[
              { value: 'top', label: 'Top' },
              { value: 'middle', label: 'Middle' },
              { value: 'bottom', label: 'Bottom' },
            ]}
            onChange={(v) => updateText('valign', v)}
          />
          <SelectInput
            label="Placement"
            value={config.text.placement}
            options={[
              { value: 'preset', label: 'Preset' },
              { value: 'random', label: 'Random' },
              { value: 'manual', label: 'Manual' },
            ]}
            onChange={(v) => updateText('placement', v)}
          />
          {config.text.placement === 'preset' && (
            <SelectInput
              label="Preset"
              value={config.text.preset ?? 'center'}
              options={[
                { value: 'center', label: 'Center' },
                { value: 'top-left', label: 'Top Left' },
                { value: 'top-center', label: 'Top Center' },
                { value: 'bottom-right', label: 'Bottom Right' },
                { value: 'bottom-center', label: 'Bottom Center' },
                { value: 'left-column', label: 'Left Column' },
                { value: 'full-width-top', label: 'Full Width Top' },
                { value: 'full-width-bottom', label: 'Full Width Bottom' },
              ]}
              onChange={(v) => updateText('preset', v)}
            />
          )}
          {config.text.placement === 'manual' && (
            <>
              <NumberInput
                label="Col"
                value={config.text.manual?.col ?? 0}
                min={0}
                max={config.grid.cols - 1}
                step={1}
                onChange={(v) =>
                  updateText('manual', {
                    ...config.text.manual,
                    col: v,
                    colSpan: config.text.manual?.colSpan ?? 2,
                    rowSpan: config.text.manual?.rowSpan ?? 1,
                  })
                }
              />
              <NumberInput
                label="Row"
                value={config.text.manual?.row ?? 0}
                min={0}
                max={config.grid.rows - 1}
                step={1}
                onChange={(v) =>
                  updateText('manual', {
                    ...config.text.manual,
                    row: v,
                    colSpan: config.text.manual?.colSpan ?? 2,
                    rowSpan: config.text.manual?.rowSpan ?? 1,
                  })
                }
              />
              <NumberInput
                label="Col Span"
                value={config.text.manual?.colSpan ?? 2}
                min={1}
                max={config.grid.cols}
                step={1}
                onChange={(v) =>
                  updateText('manual', {
                    col: config.text.manual?.col ?? 0,
                    row: config.text.manual?.row ?? 0,
                    colSpan: v,
                    rowSpan: config.text.manual?.rowSpan ?? 1,
                  })
                }
              />
              <NumberInput
                label="Row Span"
                value={config.text.manual?.rowSpan ?? 1}
                min={1}
                max={config.grid.rows}
                step={1}
                onChange={(v) =>
                  updateText('manual', {
                    col: config.text.manual?.col ?? 0,
                    row: config.text.manual?.row ?? 0,
                    colSpan: config.text.manual?.colSpan ?? 2,
                    rowSpan: v,
                  })
                }
              />
            </>
          )}
          <SelectInput
            label="Text Count"
            value={String(config.text.textCount)}
            options={[
              { value: '1', label: '1 block' },
              { value: '2', label: '2 blocks' },
              { value: '3', label: '3 blocks' },
            ]}
            onChange={(v) => updateText('textCount', Number(v))}
          />
          <CheckboxInput label="Uppercase" value={config.text.uppercase} onChange={(v) => updateText('uppercase', v)} />
          <SelectInput
            label="Text Mode"
            value={config.text.textMode}
            options={[
              { value: 'full', label: 'Full Height' },
              { value: 'padded', label: 'Padded' },
              { value: 'caps-full', label: 'Caps Full Height' },
            ]}
            onChange={(v) => updateText('textMode', v)}
          />
          {config.text.textMode === 'padded' && (
            <NumberInput
              label="Padding Y"
              value={config.text.paddingY}
              min={2}
              max={60}
              step={1}
              onChange={(v) => updateText('paddingY', v)}
            />
          )}
          <NumberInput
            label="Max Font Size"
            value={config.text.maxFontSize}
            min={12}
            max={200}
            step={1}
            onChange={(v) => updateText('maxFontSize', v)}
          />
          <NumberInput
            label="Min Font Size"
            value={config.text.minFontSize}
            min={4}
            max={100}
            step={1}
            onChange={(v) => updateText('minFontSize', v)}
          />
          <NumberInput
            label="Font Weight"
            value={config.text.fontWeight}
            min={100}
            max={900}
            step={100}
            onChange={(v) => updateText('fontWeight', v)}
          />
          <NumberInput
            label="Letter Spacing"
            value={config.text.letterSpacing}
            min={0}
            max={1}
            step={0.01}
            onChange={(v) => updateText('letterSpacing', v)}
          />
          <SelectInput
            label="Color Role"
            value={config.text.colorRole}
            options={COLOR_ROLE_OPTIONS}
            onChange={(v) => updateText('colorRole', v as ColorRole | 'auto')}
          />
          <CheckboxInput
            label="Show Background"
            value={config.text.showBackground}
            onChange={(v) => updateText('showBackground', v)}
          />
          <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
            <CheckboxInput
              label="Enable Stroke"
              value={config.text.strokeColor !== 'none'}
              onChange={(v) => updateText('strokeColor', v ? '#000000' : 'none')}
            />
            {config.text.strokeColor !== 'none' && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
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
                    Stroke Color
                    <input
                      type="color"
                      aria-label="Stroke color"
                      value={config.text.strokeColor}
                      onChange={(e) => updateText('strokeColor', e.target.value)}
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
                <NumberInput
                  label="Stroke Width"
                  value={config.text.strokeWidth}
                  min={0.5}
                  max={8}
                  step={0.5}
                  onChange={(v) => updateText('strokeWidth', v)}
                />
              </>
            )}
          </div>
          <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
            <CheckboxInput
              label="Enable Glow"
              value={config.text.glowEnabled}
              onChange={(v) => updateText('glowEnabled', v)}
            />
            {config.text.glowEnabled && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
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
                    Glow Color
                    <input
                      type="color"
                      aria-label="Glow color"
                      value={config.text.glowColor}
                      onChange={(e) => updateText('glowColor', e.target.value)}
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
                <NumberInput
                  label="Glow Blur"
                  value={config.text.glowBlur}
                  min={2}
                  max={20}
                  step={1}
                  onChange={(v) => updateText('glowBlur', v)}
                />
              </>
            )}
          </div>
        </>
      )}
    </Section>
  );
}
