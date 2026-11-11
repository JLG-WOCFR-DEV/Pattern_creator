import { Section } from '../components/Section.js';
import { CheckboxInput, NumberInput, SelectInput } from '../components/Inputs.js';
import type { GeneratorConfig } from '../../generator/types.js';
import type { ConfigHandlers } from './config-types.js';

interface CellBackgroundPanelProps {
  config: GeneratorConfig;
  handlers: ConfigHandlers;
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
      <CellBackgroundControls config={config} handlers={handlers} />
      <PlacementControls config={config} handlers={handlers} />
    </>
  );
}
