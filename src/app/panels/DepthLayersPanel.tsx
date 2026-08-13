import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { Section } from '../components/Section.js';
import { NumberInput, SelectInput, CheckboxInput } from '../components/Inputs.js';
import { buttonStyles, catalogStyles, formControlStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { ART_DIRECTION_PRESETS } from '../../palettes/art-direction.js';
import type { GeneratorConfig, GradientSpec, PaletteSpec } from '../../generator/types.js';
import { getPalette } from '../../palettes/palette-manager.js';
import { applyColorInputValue, toColorInputValue } from '../../utils/color-input.js';
import { resolveGradientColor } from '../../utils/gradient-roles.js';
import {
  GRADIENT_ANGLE_PRESETS,
  GRADIENT_STOP_CHIP_ROLES,
  GRADIENT_STOP_SELECT_OPTIONS,
  gradientCssPreview,
  nearestAnglePreset,
} from '../gradient-editor.js';
import { applyIconMode } from '../icon-mode.js';
import { applyEnabledPatternIds } from '../../templates/pattern-set.js';
import type { ConfigHandlers } from './config-types.js';

interface DepthLayersPanelProps {
  config: GeneratorConfig;
  configRef: React.MutableRefObject<GeneratorConfig>;
  defaultEnabledPatterns: string[];
  handlers: ConfigHandlers;
  setCatalogOpen: (v: boolean) => void;
}

function ArtDirectionSection({ config, handlers }: Pick<DepthLayersPanelProps, 'config' | 'handlers'>) {
  return (
    <Section title="Art Direction" hint="Composition style preset that biases pattern weights" startOpen={false}>
      <SelectInput
        label="Preset"
        value={config.artDirectionPresetId}
        options={ART_DIRECTION_PRESETS.map((preset) => ({ value: preset.id, label: preset.name }))}
        onChange={(value) => handlers.updateConfig('artDirectionPresetId', value)}
      />
    </Section>
  );
}

function IconModeSection({ config, configRef, defaultEnabledPatterns, handlers }: DepthLayersPanelProps) {
  return (
    <Section
      title="Icon Mode"
      hint="Static = Phosphor pack. Animated = ItsHover pack; decorative motion starts only after placement."
    >
      <SelectInput
        label="Style"
        value={config.iconMode}
        options={[
          { value: 'simple', label: 'Static (Phosphor)' },
          { value: 'animated', label: 'Animated (ItsHover)' },
        ]}
        onChange={(value) => {
          handlers.commitConfig(
            applyIconMode(configRef.current, value as 'simple' | 'animated', defaultEnabledPatterns),
          );
        }}
      />
      {config.iconMode === 'animated' && (
        <SelectInput
          label="Trigger"
          value={config.animatedIconTrigger}
          options={[
            { value: 'once', label: 'Play Once' },
            { value: 'hover', label: 'On Hover' },
            { value: 'auto', label: 'Auto Loop' },
          ]}
          onChange={(value) => handlers.updateConfig('animatedIconTrigger', value as 'hover' | 'once' | 'auto')}
        />
      )}
      {config.iconMode === 'animated' && config.animatedIconTrigger === 'auto' && (
        <NumberInput
          label="Pause (s)"
          value={config.animatedIconPause}
          min={0}
          max={5}
          step={0.5}
          onChange={(value) => handlers.updateConfig('animatedIconPause', value)}
        />
      )}
      <CheckboxInput
        label="Unique icons"
        value={config.uniqueIcons}
        onChange={(value) => handlers.updateConfig('uniqueIcons', value)}
      />
      <SelectInput
        label="Phosphor Weight"
        value={config.phosphorWeight}
        options={[
          { value: 'thin', label: 'Thin' },
          { value: 'light', label: 'Light' },
          { value: 'regular', label: 'Regular' },
          { value: 'bold', label: 'Bold' },
          { value: 'fill', label: 'Fill' },
        ]}
        onChange={(value) =>
          handlers.updateConfig('phosphorWeight', value as 'thin' | 'light' | 'regular' | 'bold' | 'fill')
        }
      />
    </Section>
  );
}

function GradientStopEditor({
  stopIndex,
  stop,
  palette,
  updateGradientStop,
}: {
  stopIndex: number;
  stop: GradientSpec['stops'][number];
  palette: PaletteSpec;
  updateGradientStop: ConfigHandlers['updateGradientStop'];
}) {
  return (
    <div {...stylex.props(stopIndex > 0 && workspaceStyles.gradientStopBlock)}>
      <span {...stylex.props(formControlStyles.phaseGroupLabel)}>Stop {stopIndex + 1}</span>
      <div
        role="group"
        aria-label={`Stop ${stopIndex + 1} palette role`}
        {...stylex.props(formControlStyles.gradientChipRow)}
      >
        {GRADIENT_STOP_CHIP_ROLES.map((role) => {
          const active = stop.color === role.value;
          const swatch =
            role.value === 'transparent'
              ? 'repeating-conic-gradient(#ccc 0% 25%, #fff 0% 50%) 50% / 8px 8px'
              : resolveGradientColor(role.value, palette);
          return (
            <button
              key={role.value}
              type="button"
              aria-pressed={active}
              title={role.value}
              onClick={() => updateGradientStop(stopIndex, 'color', role.value)}
              {...stylex.props(formControlStyles.gradientChip, active && formControlStyles.gradientChipActive)}
            >
              <span
                aria-hidden
                {...stylex.props(formControlStyles.gradientChipSwatch)}
                style={{ background: swatch }}
              />
              {role.label}
            </button>
          );
        })}
      </div>
      <SelectInput
        label="Role"
        value={stop.color}
        options={[...GRADIENT_STOP_SELECT_OPTIONS]}
        onChange={(v) => updateGradientStop(stopIndex, 'color', v)}
      />
      <NumberInput
        label="Offset"
        value={stop.offset}
        min={0}
        max={1}
        step={0.05}
        onChange={(v) => updateGradientStop(stopIndex, 'offset', v)}
      />
    </div>
  );
}

function GradientOverlayEditor({
  config,
  updateGradientOverlay,
  updateGradientSpec,
  updateGradientStop,
}: {
  config: GeneratorConfig;
  updateGradientOverlay: ConfigHandlers['updateGradientOverlay'];
  updateGradientSpec: ConfigHandlers['updateGradientSpec'];
  updateGradientStop: ConfigHandlers['updateGradientStop'];
}) {
  const palette = getPalette(config.paletteId);
  const spec = config.visualDepth.gradientOverlay.spec;
  const preview = gradientCssPreview(spec, palette);
  const activeAngle = nearestAnglePreset(spec.angle);

  return (
    <>
      <div
        aria-hidden
        title="Gradient preview"
        {...stylex.props(formControlStyles.gradientPreview)}
        style={{ backgroundImage: preview, opacity: config.visualDepth.gradientOverlay.opacity }}
      />
      <SelectInput
        label="Type"
        value={spec.type}
        options={[
          { value: 'linear', label: 'Linear' },
          { value: 'radial', label: 'Radial' },
        ]}
        onChange={(v) => updateGradientSpec('type', v)}
      />
      {spec.type === 'linear' && (
        <>
          <span {...stylex.props(formControlStyles.phaseGroupLabel)}>Angle</span>
          <div role="group" aria-label="Gradient angle presets" {...stylex.props(formControlStyles.gradientAngleRow)}>
            {GRADIENT_ANGLE_PRESETS.map((angle) => (
              <button
                key={angle}
                type="button"
                aria-pressed={activeAngle === angle && Math.abs(spec.angle - angle) < 1}
                onClick={() => updateGradientSpec('angle', angle)}
                {...stylex.props(
                  formControlStyles.gradientAngleChip,
                  Math.abs(spec.angle - angle) < 1 && formControlStyles.gradientAngleChipActive,
                )}
              >
                {angle}°
              </button>
            ))}
          </div>
          <NumberInput
            label="Angle"
            value={spec.angle}
            min={0}
            max={360}
            step={5}
            onChange={(v) => updateGradientSpec('angle', v)}
          />
        </>
      )}
      <NumberInput
        label="Opacity"
        value={config.visualDepth.gradientOverlay.opacity}
        min={0}
        max={1}
        step={0.05}
        onChange={(v) => updateGradientOverlay('opacity', v)}
      />
      {spec.stops.map((stop, i) => (
        <GradientStopEditor
          key={`${stop.color}-${stop.offset}-${i}`}
          stopIndex={i}
          stop={stop}
          palette={palette}
          updateGradientStop={updateGradientStop}
        />
      ))}
    </>
  );
}

function LayersSection({ config, handlers }: Pick<DepthLayersPanelProps, 'config' | 'handlers'>) {
  return (
    <Section title="Layers" hint="Layer visibility, stacking order, and depth" startOpen={false}>
      {config.layers.map((layer) => (
        <div key={layer.id} {...stylex.props(workspaceStyles.layerCard)}>
          <div {...stylex.props(workspaceStyles.layerHeader)}>
            <input
              type="checkbox"
              aria-label={`${layer.name} visibility`}
              checked={layer.visible}
              onChange={(event) => handlers.updateLayer(layer.id, 'visible', event.target.checked)}
              disabled={layer.id === 'cellBg'}
              title={layer.id === 'cellBg' ? 'Controlled by Cell Background toggle' : undefined}
            />
            <span {...stylex.props(workspaceStyles.layerName)}>{layer.name}</span>
            <span {...stylex.props(workspaceStyles.layerMeta)}>z:{layer.zIndex}</span>
          </div>
          {layer.visible && (
            <>
              <NumberInput
                label="Opacity"
                value={layer.opacity ?? 1}
                min={0}
                max={1}
                step={0.05}
                onChange={(value) => handlers.updateLayer(layer.id, 'opacity', value)}
              />
              <SelectInput
                label="Blend"
                value={layer.blendMode ?? 'normal'}
                options={[
                  { value: 'normal', label: 'Normal' },
                  { value: 'multiply', label: 'Multiply' },
                  { value: 'screen', label: 'Screen' },
                  { value: 'overlay', label: 'Overlay' },
                  { value: 'soft-light', label: 'Soft light' },
                ]}
                onChange={(value) => handlers.updateLayer(layer.id, 'blendMode', value)}
              />
              <NumberInput
                label="z-Index"
                value={layer.zIndex}
                min={0}
                max={10}
                step={1}
                onChange={(value) => handlers.updateLayer(layer.id, 'zIndex', value)}
              />
              <NumberInput
                label="Depth"
                value={layer.depth}
                min={0}
                max={5}
                step={0.1}
                onChange={(value) => handlers.updateLayer(layer.id, 'depth', value)}
              />
              <NumberInput
                label="Parallax"
                value={layer.parallax}
                min={0}
                max={2}
                step={0.1}
                onChange={(value) => handlers.updateLayer(layer.id, 'parallax', value)}
              />
            </>
          )}
        </div>
      ))}
    </Section>
  );
}

function DepthActions({ configRef, handlers, setCatalogOpen }: DepthLayersPanelProps) {
  return (
    <div {...stylex.props(catalogStyles.sidebarAction)}>
      <Button {...stylex.props(buttonStyles.fullBtn)} onClick={() => setCatalogOpen(true)}>
        Pattern Catalog
      </Button>
      <Button
        {...stylex.props(buttonStyles.warningBtn)}
        title="Disable all patterns to start fresh"
        onClick={() => handlers.commitConfig(applyEnabledPatternIds(configRef.current, []))}
      >
        Reset
      </Button>
    </div>
  );
}

export function DepthLayersPanel({
  config,
  configRef,
  defaultEnabledPatterns,
  handlers,
  setCatalogOpen,
}: DepthLayersPanelProps) {
  const {
    updateVisualDepth,
    updateGradientOverlay,
    updateGradientSpec,
    updateGradientStop,
    updateBlockShadow,
    updateTextShadow,
  } = handlers;

  return (
    <>
      <ArtDirectionSection config={config} handlers={handlers} />
      <IconModeSection
        config={config}
        configRef={configRef}
        defaultEnabledPatterns={defaultEnabledPatterns}
        handlers={handlers}
        setCatalogOpen={setCatalogOpen}
      />

      <Section title="Visual Depth" hint="Gradients, blend modes, shadows">
        <CheckboxInput
          label="Gradient Overlay"
          value={config.visualDepth.gradientOverlay.enabled}
          onChange={(v) => updateGradientOverlay('enabled', v)}
        />
        {config.visualDepth.gradientOverlay.enabled && (
          <GradientOverlayEditor
            config={config}
            updateGradientOverlay={updateGradientOverlay}
            updateGradientSpec={updateGradientSpec}
            updateGradientStop={updateGradientStop}
          />
        )}
        <div {...stylex.props(workspaceStyles.depthDivider)}>
          <SelectInput
            label="Blend Mode"
            value={config.visualDepth.globalBlendMode}
            options={[
              { value: 'normal', label: 'Normal (off)' },
              { value: 'multiply', label: 'Multiply' },
              { value: 'screen', label: 'Screen' },
              { value: 'overlay', label: 'Overlay' },
              { value: 'color-dodge', label: 'Color Dodge' },
              { value: 'color-burn', label: 'Color Burn' },
              { value: 'soft-light', label: 'Soft Light' },
              { value: 'hard-light', label: 'Hard Light' },
              { value: 'difference', label: 'Difference' },
              { value: 'exclusion', label: 'Exclusion' },
            ]}
            onChange={(v) => updateVisualDepth('globalBlendMode', v)}
          />
        </div>
        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
          <CheckboxInput
            label="Block Shadow"
            value={config.visualDepth.blockShadow.enabled}
            onChange={(v) => updateBlockShadow('enabled', v)}
          />
          {config.visualDepth.blockShadow.enabled && (
            <>
              <NumberInput
                label="Offset X"
                value={config.visualDepth.blockShadow.dx}
                min={-20}
                max={20}
                step={1}
                onChange={(v) => updateBlockShadow('dx', v)}
              />
              <NumberInput
                label="Offset Y"
                value={config.visualDepth.blockShadow.dy}
                min={-20}
                max={20}
                step={1}
                onChange={(v) => updateBlockShadow('dy', v)}
              />
              <NumberInput
                label="Blur"
                value={config.visualDepth.blockShadow.blur}
                min={0}
                max={30}
                step={1}
                onChange={(v) => updateBlockShadow('blur', v)}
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
                  Color
                  <input
                    type="color"
                    aria-label="Block shadow color"
                    value={toColorInputValue(config.visualDepth.blockShadow.color)}
                    onChange={(e) =>
                      updateBlockShadow(
                        'color',
                        applyColorInputValue(e.target.value, config.visualDepth.blockShadow.color),
                      )
                    }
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
        </div>
        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
          <CheckboxInput
            label="Text Shadow"
            value={config.visualDepth.textShadow.enabled}
            onChange={(v) => updateTextShadow('enabled', v)}
          />
          {config.visualDepth.textShadow.enabled && (
            <>
              <NumberInput
                label="Offset X"
                value={config.visualDepth.textShadow.dx}
                min={-20}
                max={20}
                step={1}
                onChange={(v) => updateTextShadow('dx', v)}
              />
              <NumberInput
                label="Offset Y"
                value={config.visualDepth.textShadow.dy}
                min={-20}
                max={20}
                step={1}
                onChange={(v) => updateTextShadow('dy', v)}
              />
              <NumberInput
                label="Blur"
                value={config.visualDepth.textShadow.blur}
                min={0}
                max={30}
                step={1}
                onChange={(v) => updateTextShadow('blur', v)}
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
                  Color
                  <input
                    type="color"
                    aria-label="Text shadow color"
                    value={toColorInputValue(config.visualDepth.textShadow.color)}
                    onChange={(e) =>
                      updateTextShadow(
                        'color',
                        applyColorInputValue(e.target.value, config.visualDepth.textShadow.color),
                      )
                    }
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
        </div>
      </Section>

      <LayersSection config={config} handlers={handlers} />
      <DepthActions
        config={config}
        configRef={configRef}
        defaultEnabledPatterns={defaultEnabledPatterns}
        handlers={handlers}
        setCatalogOpen={setCatalogOpen}
      />
    </>
  );
}
