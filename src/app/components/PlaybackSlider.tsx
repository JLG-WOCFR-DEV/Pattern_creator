import { Slider } from '@base-ui/react/slider';
import * as stylex from '@stylexjs/stylex';
import { formControlStyles } from '../../styles/components.stylex';

function appendClassName(props: ReturnType<typeof stylex.props>, className: string): ReturnType<typeof stylex.props> {
  return { ...props, className: `${props.className ?? ''} ${className}`.trim() };
}

function asNumber(raw: number | readonly number[]): number | undefined {
  const value = typeof raw === 'number' ? raw : raw[0];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

type PlaybackSliderProps = {
  value: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  /** Stable hook for e2e track clicks. Default matches Create Preview. */
  controlClassName?: string;
};

/** Playback-only Base UI slider — not a config field, so it skips FormSlider undo. */
export function PlaybackSlider({ value, onChange, ariaLabel, controlClassName = 'scrubber' }: PlaybackSliderProps) {
  const percent = `${Math.round(value * 100)}%`;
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
            {...stylex.props(formControlStyles.sliderThumb)}
          />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
}
