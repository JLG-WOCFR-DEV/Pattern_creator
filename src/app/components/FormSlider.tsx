import { useRef } from 'react';
import { Slider } from '@base-ui/react/slider';
import * as stylex from '@stylexjs/stylex';
import { formControlStyles, panelStyles } from '../../styles/components.stylex';
import { useConfigEditLifecycle } from './ConfigEditContext.js';

export type FormSliderLayout = 'stack' | 'row';

type FormSliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
  /**
   * `stack` — vertical Create field (default).
   * `row` — horizontal Advanced inspector row (label left, slider right).
   */
  layout?: FormSliderLayout;
  'aria-label'?: string;
};

/**
 * Base UI slider with undo-friendly begin/complete lifecycle for config edits.
 */
export function FormSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  formatValue = (v) => String(v),
  layout = 'stack',
  'aria-label': ariaLabel,
}: FormSliderProps) {
  const configEdit = useConfigEditLifecycle();
  const editingRef = useRef(false);
  const isRow = layout === 'row';

  const begin = () => {
    if (editingRef.current) return;
    editingRef.current = true;
    configEdit.begin();
  };

  const complete = () => {
    if (!editingRef.current) return;
    editingRef.current = false;
    configEdit.complete();
  };

  const slider = (
    <Slider.Root
      value={value}
      min={min}
      max={max}
      step={step}
      onValueChange={(next) => {
        begin();
        if (typeof next === 'number' && Number.isFinite(next)) onChange(next);
      }}
      onValueCommitted={() => complete()}
      {...stylex.props(formControlStyles.sliderRoot, isRow && formControlStyles.sliderRootRow)}
    >
      <Slider.Control {...stylex.props(formControlStyles.sliderControl)}>
        <Slider.Track {...stylex.props(formControlStyles.sliderTrack)}>
          <Slider.Indicator {...stylex.props(formControlStyles.sliderIndicator)} />
          <Slider.Thumb aria-label={ariaLabel ?? label} {...stylex.props(formControlStyles.sliderThumb)} />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );

  if (isRow) {
    return (
      <div {...stylex.props(panelStyles.controlRow)}>
        <span {...stylex.props(panelStyles.controlLabel)}>{label}</span>
        <div {...stylex.props(formControlStyles.sliderRowBody)}>
          {slider}
          <span {...stylex.props(formControlStyles.sliderValue)}>{formatValue(value)}</span>
        </div>
      </div>
    );
  }

  return (
    <div {...stylex.props(formControlStyles.field)}>
      <div {...stylex.props(formControlStyles.sliderHeader)}>
        <span {...stylex.props(formControlStyles.fieldLabel)}>{label}</span>
        <span {...stylex.props(formControlStyles.sliderValue)}>{formatValue(value)}</span>
      </div>
      {slider}
    </div>
  );
}
