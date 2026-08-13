import * as stylex from '@stylexjs/stylex';
import { Section } from '../components/Section.js';
import { CheckboxInput, NumberInput, SelectInput } from '../components/Inputs.js';
import { motionStyles } from '../../styles/components.stylex';
import type { GeneratorConfig, RevealDirection } from '../../generator/types.js';
import type { ConfigHandlers } from './config-types.js';
import { MotionPanel } from './MotionPanel.js';

interface CellBackgroundPanelProps {
  config: GeneratorConfig;
  handlers: ConfigHandlers;
}

const DIRECTION_OPTIONS = [
  { value: 'left-to-right', label: 'Left to right' },
  { value: 'right-to-left', label: 'Right to left' },
  { value: 'top-to-bottom', label: 'Top to bottom' },
  { value: 'bottom-to-top', label: 'Bottom to top' },
  { value: 'center-horizontal', label: 'Center horizontally' },
  { value: 'center-vertical', label: 'Center vertically' },
] as const;

function RandomDirectionControls({ config, handlers }: CellBackgroundPanelProps) {
  const { updateCellAnimation } = handlers;
  return (
    <fieldset {...stylex.props(motionStyles.directionFieldset)}>
      <legend {...stylex.props(motionStyles.directionLegend)}>Allowed directions</legend>
      <div {...stylex.props(motionStyles.directionList)}>
        {DIRECTION_OPTIONS.map(({ value, label }) => (
          <label key={value} {...stylex.props(motionStyles.directionOption)}>
            <input
              type="checkbox"
              checked={config.cellAnimation.randomDirections.includes(value)}
              onChange={() => {
                const next = config.cellAnimation.randomDirections.includes(value)
                  ? config.cellAnimation.randomDirections.filter((direction) => direction !== value)
                  : [...config.cellAnimation.randomDirections, value as RevealDirection];
                updateCellAnimation('randomDirections', next);
              }}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CellSelectionControls({ config, handlers }: CellBackgroundPanelProps) {
  const { updateCellAnimation } = handlers;
  return (
    <>
      <SelectInput
        label="Cells"
        value={config.cellAnimation.mode}
        options={[
          { value: 'all', label: 'All cells' },
          { value: 'random', label: 'Random cells' },
        ]}
        onChange={(value) => updateCellAnimation('mode', value)}
      />
      {config.cellAnimation.mode === 'random' && (
        <NumberInput
          label="Probability"
          value={config.cellAnimation.randomProbability}
          min={0}
          max={1}
          step={0.05}
          onChange={(value) => updateCellAnimation('randomProbability', value)}
        />
      )}
      <SelectInput
        label="Direction"
        value={config.cellAnimation.direction}
        options={[...DIRECTION_OPTIONS, { value: 'random', label: 'Random' }]}
        onChange={(value) => updateCellAnimation('direction', value)}
      />
      {config.cellAnimation.direction === 'random' && <RandomDirectionControls config={config} handlers={handlers} />}
    </>
  );
}

function CellTimingControls({ config, handlers }: CellBackgroundPanelProps) {
  const { updateCellAnimation } = handlers;
  return (
    <>
      <SelectInput
        label="Stagger order"
        value={config.cellAnimation.staggerMode}
        options={[
          { value: 'linear', label: 'Directional' },
          { value: 'center-out', label: 'Center to outside' },
          { value: 'outside-in', label: 'Outside to center' },
          { value: 'diagonal', label: 'Diagonal' },
          { value: 'spiral', label: 'Spiral' },
          { value: 'columns', label: 'Columns' },
          { value: 'rows', label: 'Rows' },
          { value: 'random', label: 'Random' },
        ]}
        onChange={(value) => updateCellAnimation('staggerMode', value)}
      />
      <NumberInput
        label="Duration (ms)"
        value={config.cellAnimation.durationMs}
        min={100}
        max={2000}
        step={50}
        onChange={(value) => updateCellAnimation('durationMs', value)}
      />
      <NumberInput
        label="Stagger (ms)"
        value={config.cellAnimation.staggerMs}
        min={0}
        max={200}
        step={5}
        onChange={(value) => updateCellAnimation('staggerMs', value)}
      />
      <EasingControl config={config} handlers={handlers} />
    </>
  );
}

function EasingControl({ config, handlers }: CellBackgroundPanelProps) {
  return (
    <SelectInput
      label="Easing"
      value={config.animation.easing}
      options={[
        { value: 'linear', label: 'Linear' },
        { value: 'easeOutCubic', label: 'Ease out cubic' },
        { value: 'easeInOutCubic', label: 'Ease in-out cubic' },
        { value: 'easeOutBack', label: 'Ease out back' },
        { value: 'easeInOutBack', label: 'Ease in-out back' },
        { value: 'easeOutElastic', label: 'Ease out elastic' },
        { value: 'easeOutBounce', label: 'Ease out bounce' },
        { value: 'easeInOutExpo', label: 'Ease in-out expo' },
      ]}
      onChange={(value) =>
        handlers.updateConfig('animation', {
          ...config.animation,
          easing: value as GeneratorConfig['animation']['easing'],
        })
      }
    />
  );
}

function AdvancedCellReveal({ config, handlers }: CellBackgroundPanelProps) {
  return (
    <>
      <CheckboxInput
        label="Animate fill"
        value={config.cellAnimation.enabled}
        onChange={(value) => handlers.updateCellAnimation('enabled', value)}
      />
      {config.cellAnimation.enabled && (
        <>
          <CellSelectionControls config={config} handlers={handlers} />
          <CellTimingControls config={config} handlers={handlers} />
        </>
      )}
    </>
  );
}

function CellBackgroundControls({ config, handlers }: CellBackgroundPanelProps) {
  return (
    <Section title="Cell Background" hint="Background fill for each grid cell" startOpen={false}>
      <CheckboxInput
        label="Enabled"
        value={config.cellBackground.enabled}
        onChange={(value) => handlers.updateCellBackground('enabled', value)}
      />
      {config.cellBackground.enabled && (
        <>
          <SelectInput
            label="Color role"
            value={config.cellBackground.colorRole}
            options={[
              { value: 'panelBg', label: 'Panel background' },
              { value: 'panelBgAlt', label: 'Panel alternate' },
              { value: 'canvasBg', label: 'Canvas background' },
              { value: 'foreground', label: 'Foreground' },
              { value: 'accentA', label: 'Accent A' },
              { value: 'accentB', label: 'Accent B' },
              { value: 'accentC', label: 'Accent C' },
            ]}
            onChange={(value) => handlers.updateCellBackground('colorRole', value)}
          />
          <NumberInput
            label="Opacity"
            value={config.cellBackground.opacity}
            min={0}
            max={1}
            step={0.05}
            onChange={(value) => handlers.updateCellBackground('opacity', value)}
          />
        </>
      )}
    </Section>
  );
}

function PlacementControls({ config, handlers }: CellBackgroundPanelProps) {
  const fields = [
    ['Density', 'patternDensity', config.density.patternDensity],
    ['Large panels', 'largePanelProbability', config.density.largePanelProbability],
    ['Empty space', 'emptySpaceProbability', config.density.emptySpaceProbability],
    ['Overlay density', 'overlayDensity', config.density.overlayDensity],
  ] as const;
  return (
    <Section title="Placement" hint="Pattern density and panel distribution" startOpen={false}>
      {fields.map(([label, key, value]) => (
        <NumberInput
          key={key}
          label={label}
          value={value}
          min={0}
          max={1}
          step={0.05}
          onChange={(next) => handlers.updateDensity(key, next)}
        />
      ))}
    </Section>
  );
}

export function CellBackgroundPanel({ config, handlers }: CellBackgroundPanelProps) {
  return (
    <>
      <MotionPanel
        config={config}
        handlers={handlers}
        advancedReveal={<AdvancedCellReveal config={config} handlers={handlers} />}
      />
      <CellBackgroundControls config={config} handlers={handlers} />
      <PlacementControls config={config} handlers={handlers} />
    </>
  );
}
