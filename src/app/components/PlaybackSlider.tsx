import { Slider } from '@base-ui/react/slider';
import * as stylex from '@stylexjs/stylex';
import { formControlStyles } from '../../styles/components.stylex';
import { appendClassName } from '../append-class-name.js';

function asNumber(raw: number | readonly number[]): number | undefined {
  const value = typeof raw === 'number' ? raw : raw[0];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

type PlaybackSliderProps = {
  value: number;
  onChange: (value: number) => void;
  /** The thumb was pressed. Base UI reports no change until it moves, but playback must stop under the hand. */
  onGrab: () => void;
  ariaLabel: string;
  /** Spoken position, for example "1.2 s of 2.4 s". Defaults to a percentage. */
  valueText?: string;
  /** Stable hook for e2e track clicks. Default matches the Motion transport. */
  controlClassName?: string;
};

/** Playback-only Base UI slider — not a config field, so it skips FormSlider undo. */
export function PlaybackSlider({
  value,
  onChange,
  onGrab,
  ariaLabel,
  valueText,
  controlClassName = 'scrubber',
}: PlaybackSliderProps) {
  const percent = valueText ?? `${Math.round(value * 100)}%`;
  const controlProps = appendClassName(stylex.props(formControlStyles.sliderControl), controlClassName);

  return (
    <Slider.Root
      value={value}
      min={0}
      max={1}
      step={0.001}
      onValueChange={(next) => {
        const resolved = asNumber(next);
        if (resolved !== undefined) onChange(resolved);
      }}
      {...stylex.props(formControlStyles.sliderRoot)}
    >
      <Slider.Control {...controlProps}>
        <Slider.Track {...stylex.props(formControlStyles.sliderTrack)}>
          <Slider.Indicator {...stylex.props(formControlStyles.sliderIndicator)} />
          <Slider.Thumb
            aria-label={ariaLabel}
            aria-valuetext={percent}
            onPointerDown={(event) => {
              if (event.button === 0) onGrab();
            }}
            {...stylex.props(formControlStyles.sliderThumb)}
          />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
}
