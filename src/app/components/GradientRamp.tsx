import { useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { GradientSpec, PaletteSpec } from '../../generator/types.js';
import { formControlStyles } from '../../styles/components.stylex';
import {
  MAX_GRADIENT_STOPS,
  MIN_GRADIENT_STOPS,
  addGradientStop,
  moveGradientStop,
  normalizeGradientStops,
  removeGradientStop,
} from '../../utils/gradient-stops.js';
import { resolveGradientColor } from '../../utils/gradient-roles.js';
import { GRADIENT_STOP_CHIP_ROLES, gradientCssPreview } from '../gradient-editor.js';

type GradientRampProps = {
  spec: GradientSpec;
  palette: PaletteSpec;
  opacity: number;
  onChangeStops: (stops: GradientSpec['stops']) => void;
};

function offsetFromPointer(el: HTMLElement, clientX: number): number {
  const box = el.getBoundingClientRect();
  if (box.width <= 0) return 0;
  return Math.min(1, Math.max(0, (clientX - box.left) / box.width));
}

function checkerFor(color: string): string | undefined {
  return color === 'transparent' ? 'repeating-conic-gradient(#c4c4c4 0% 25%, #fff 0% 50%) 50% / 8px 8px' : undefined;
}

export function GradientRamp({ spec, palette, opacity, onChangeStops }: GradientRampProps) {
  const rampRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(0);
  const dragIndex = useRef<number | null>(null);
  const selectedIndex = Math.min(selected, spec.stops.length - 1);
  const selectedStop = spec.stops[selectedIndex] ?? spec.stops[0]!;

  const preview = gradientCssPreview(spec, palette);

  const selectAndMaybeAdd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const offset = offsetFromPointer(event.currentTarget, event.clientX);
    if (spec.stops.length >= MAX_GRADIENT_STOPS) {
      const nearest = spec.stops.reduce(
        (best, stop, index) =>
          Math.abs(stop.offset - offset) < Math.abs(spec.stops[best]!.offset - offset) ? index : best,
        0,
      );
      setSelected(nearest);
      return;
    }
    const next = addGradientStop(spec.stops, offset);
    onChangeStops(next);
    setSelected(next.length - 1);
  };

  const beginDrag = (index: number, event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setSelected(index);
    dragIndex.current = index;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const index = dragIndex.current;
    const ramp = rampRef.current;
    if (index === null || !ramp) return;
    onChangeStops(moveGradientStop(spec.stops, index, offsetFromPointer(ramp, event.clientX)));
  };

  const endDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (dragIndex.current === null) return;
    dragIndex.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const nudge = (index: number, delta: number) => {
    const current = spec.stops[index];
    if (!current) return;
    onChangeStops(moveGradientStop(spec.stops, index, current.offset + delta));
  };

  return (
    <div>
      <div
        ref={rampRef}
        role="group"
        aria-label="Gradient stops"
        title="Click the bar to add a color. Drag a handle to move it."
        {...stylex.props(formControlStyles.gradientRamp)}
        style={{ backgroundImage: preview, opacity }}
        onPointerDown={selectAndMaybeAdd}
      >
        {spec.stops.map((stop, index) => {
          const fill = resolveGradientColor(stop.color, palette);
          const active = index === selectedIndex;
          const sameColorBefore = spec.stops.slice(0, index).filter((item) => item.color === stop.color).length;
          return (
            <button
              key={`${stop.color}-${sameColorBefore}`}
              type="button"
              role="slider"
              aria-label={`Stop ${index + 1}, ${Math.round(stop.offset * 100)} percent`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(stop.offset * 100)}
              {...stylex.props(
                formControlStyles.gradientRampHandle,
                active && formControlStyles.gradientRampHandleActive,
              )}
              style={{
                left: `${stop.offset * 100}%`,
                backgroundColor: fill === 'transparent' ? '#fff' : fill,
                backgroundImage: checkerFor(stop.color),
              }}
              onPointerDown={(event) => beginDrag(index, event)}
              onPointerMove={onDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onFocus={() => setSelected(index)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft') {
                  event.preventDefault();
                  nudge(index, event.shiftKey ? -0.05 : -0.02);
                } else if (event.key === 'ArrowRight') {
                  event.preventDefault();
                  nudge(index, event.shiftKey ? 0.05 : 0.02);
                } else if (event.key === 'Backspace' || event.key === 'Delete') {
                  event.preventDefault();
                  if (spec.stops.length <= MIN_GRADIENT_STOPS) return;
                  onChangeStops(removeGradientStop(spec.stops, index));
                  setSelected(Math.max(0, index - 1));
                }
              }}
            />
          );
        })}
      </div>

      <div {...stylex.props(formControlStyles.gradientStopToolbar)}>
        <span {...stylex.props(formControlStyles.gradientStopMeta)}>
          Stop {selectedIndex + 1} · {Math.round(selectedStop.offset * 100)}%
        </span>
        <div {...stylex.props(formControlStyles.gradientStopActions)}>
          <button
            type="button"
            aria-label="Add color stop"
            title="Add a color in the largest gap"
            disabled={spec.stops.length >= MAX_GRADIENT_STOPS}
            {...stylex.props(formControlStyles.gradientStopAction)}
            onClick={() => {
              const next = addGradientStop(spec.stops);
              onChangeStops(next);
              setSelected(next.length - 1);
            }}
          >
            +
          </button>
          <button
            type="button"
            aria-label="Remove selected color stop"
            title="Remove the selected color"
            disabled={spec.stops.length <= MIN_GRADIENT_STOPS}
            {...stylex.props(formControlStyles.gradientStopAction)}
            onClick={() => {
              onChangeStops(removeGradientStop(spec.stops, selectedIndex));
              setSelected(Math.max(0, selectedIndex - 1));
            }}
          >
            −
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label={`Stop ${selectedIndex + 1} palette role`}
        {...stylex.props(formControlStyles.gradientChipRow)}
      >
        {GRADIENT_STOP_CHIP_ROLES.map((role) => {
          const active = selectedStop.color === role.value;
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
              onClick={() =>
                onChangeStops(
                  normalizeGradientStops(
                    spec.stops.map((stop, i) => (i === selectedIndex ? { ...stop, color: role.value } : stop)),
                  ),
                )
              }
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
    </div>
  );
}
