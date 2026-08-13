import { Select } from '@base-ui/react/select';
import * as stylex from '@stylexjs/stylex';
import { formControlStyles, panelStyles } from '../../styles/components.stylex';

export type FormSelectOption = {
  value: string;
  label: string;
};

export type FormSelectLayout = 'stack' | 'row';

type FormSelectProps = {
  label: string;
  value: string;
  options: readonly FormSelectOption[];
  onChange: (value: string) => void;
  /**
   * `stack` — vertical Create field (default).
   * `row` — horizontal Advanced inspector row (label left, trigger right).
   */
  layout?: FormSelectLayout;
  'aria-label'?: string;
};

/**
 * Accessible Base UI select for Create and Advanced inspector surfaces.
 * Uses items map so the trigger shows the human label, not the raw id.
 */
export function FormSelect({
  label,
  value,
  options,
  onChange,
  layout = 'stack',
  'aria-label': ariaLabel,
}: FormSelectProps) {
  const items = options.map((option) => ({ value: option.value, label: option.label }));
  const isRow = layout === 'row';

  return (
    <div {...stylex.props(isRow ? panelStyles.controlRow : formControlStyles.field)}>
      {isRow ? (
        <span {...stylex.props(panelStyles.controlLabel)}>{label}</span>
      ) : (
        <span {...stylex.props(formControlStyles.fieldLabel)}>{label}</span>
      )}
      <Select.Root
        value={value}
        onValueChange={(next) => {
          if (typeof next === 'string') onChange(next);
        }}
        items={items}
      >
        <Select.Trigger
          aria-label={ariaLabel ?? label}
          {...stylex.props(formControlStyles.selectTrigger, isRow && formControlStyles.selectTriggerRow)}
        >
          <Select.Value />
          <Select.Icon {...stylex.props(formControlStyles.selectIcon)}>▾</Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner sideOffset={4} {...stylex.props(formControlStyles.selectPositioner)}>
            <Select.Popup {...stylex.props(formControlStyles.selectPopup)}>
              <Select.List {...stylex.props(formControlStyles.selectList)}>
                {options.map((option) => (
                  <Select.Item
                    key={option.value}
                    value={option.value}
                    label={option.label}
                    {...stylex.props(formControlStyles.selectItem)}
                  >
                    <Select.ItemText>{option.label}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
