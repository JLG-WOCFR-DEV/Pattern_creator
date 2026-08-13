import { useId, useRef, useState } from 'react';
import { Checkbox } from '@base-ui/react/checkbox';
import { Slider } from '@base-ui/react/slider';
import * as stylex from '@stylexjs/stylex';
import { panelStyles, inputStyles, checkboxStyles, formControlStyles } from '../../styles/components.stylex';
import { useConfigEditLifecycle } from './ConfigEditContext.js';
import { FieldHint } from './FieldHint.js';
import { FormSelect } from './FormSelect.js';
// Advanced adapters: Select → FormSelect row; Number → Base UI Slider + number; Checkbox → Base UI.

export function NumberInput({
  label,
  value,
  min,
  max,
  step,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  /** Optional tooltip explaining the control (Base UI Tooltip). */
  hint?: string;
}) {
  const inputId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const displayedValue = draft ?? String(value);
  const configEdit = useConfigEditLifecycle();
  const editingRangeRef = useRef(false);

  const beginRangeEdit = () => {
    if (editingRangeRef.current) return;
    editingRangeRef.current = true;
    configEdit.begin();
  };

  const completeRangeEdit = () => {
    if (!editingRangeRef.current) return;
    editingRangeRef.current = false;
    configEdit.complete();
  };

  const commitDraft = () => {
    const parsed = Number(displayedValue);
    if (!Number.isFinite(parsed)) {
      setDraft(null);
      return;
    }

    const stepped = min + Math.round((parsed - min) / step) * step;
    const precision = Math.max(0, String(step).split('.')[1]?.length ?? 0);
    const next = Number(Math.min(max, Math.max(min, stepped)).toFixed(precision));
    setDraft(null);
    if (next !== value) onChange(next);
  };

  return (
    <div {...stylex.props(panelStyles.controlRow)}>
      <div {...stylex.props(panelStyles.controlLabel, formControlStyles.fieldLabelWithHint)}>
        <label htmlFor={inputId}>{label}</label>
        {hint ? <FieldHint label={label} hint={hint} /> : null}
      </div>
      <div {...stylex.props(inputStyles.numberInput)}>
        <Slider.Root
          value={value}
          min={min}
          max={max}
          step={step}
          onValueChange={(next) => {
            beginRangeEdit();
            if (typeof next === 'number' && Number.isFinite(next)) onChange(next);
          }}
          onValueCommitted={() => completeRangeEdit()}
          {...stylex.props(formControlStyles.sliderRoot, formControlStyles.sliderRootRow)}
        >
          <Slider.Control {...stylex.props(formControlStyles.sliderControl)}>
            <Slider.Track {...stylex.props(formControlStyles.sliderTrack)}>
              <Slider.Indicator {...stylex.props(formControlStyles.sliderIndicator)} />
              <Slider.Thumb aria-label={label} {...stylex.props(formControlStyles.sliderThumb)} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
        <input
          id={inputId}
          type="number"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={displayedValue}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitDraft();
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              setDraft(null);
              e.currentTarget.blur();
            }
          }}
          {...stylex.props(inputStyles.numberInputValue)}
        />
      </div>
    </div>
  );
}

export function TextInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div {...stylex.props(panelStyles.controlRow)}>
      <label {...stylex.props(panelStyles.controlLabel)}>{label}</label>
      <input
        type="text"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...stylex.props(inputStyles.textInput)}
      />
    </div>
  );
}

export function SelectInput({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (v: string) => void;
}) {
  return <FormSelect layout="row" label={label} value={value} options={options} onChange={onChange} />;
}

export function CheckboxInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div {...stylex.props(panelStyles.controlRow, checkboxStyles.clickableRow)}>
      <span {...stylex.props(panelStyles.controlLabel)}>{label}</span>
      <Checkbox.Root
        checked={value}
        onCheckedChange={(checked) => onChange(Boolean(checked))}
        aria-label={label}
        {...stylex.props(formControlStyles.checkboxRoot)}
      >
        <Checkbox.Indicator {...stylex.props(formControlStyles.checkboxIndicator)}>✓</Checkbox.Indicator>
      </Checkbox.Root>
    </div>
  );
}
