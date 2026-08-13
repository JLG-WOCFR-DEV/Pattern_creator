import { Tooltip } from '@base-ui/react/tooltip';
import * as stylex from '@stylexjs/stylex';
import { formControlStyles } from '../../styles/components.stylex';

/**
 * Compact Base UI tooltip trigger for control labels (intensity, blend, etc.).
 */
export function FieldHint({ label, hint }: { label: string; hint: string }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        type="button"
        aria-label={`${label}: more info`}
        {...stylex.props(formControlStyles.fieldHintTrigger)}
      >
        ?
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} {...stylex.props(formControlStyles.tooltipPositioner)}>
          <Tooltip.Popup {...stylex.props(formControlStyles.tooltipPopup)}>
            <Tooltip.Viewport>{hint}</Tooltip.Viewport>
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
