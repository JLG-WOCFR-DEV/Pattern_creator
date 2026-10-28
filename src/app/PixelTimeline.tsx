import { useMemo } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig, PaletteSpec } from '../generator/types.js';
import { fitGridToCanvas } from '../generator/grid.js';
import { getPixelStateTime, renderPixelMotionSvg } from '../renderers/motion/pixel-sequence.js';
import { buttonStyles } from '../styles/components.stylex';
import { studioStyles } from '../styles/studio.stylex';

export function PixelTimeline({
  config,
  palette,
  onSelect,
}: {
  config: GeneratorConfig;
  palette: PaletteSpec;
  onSelect: (id: string) => void;
}) {
  const thumbnails = useMemo(() => {
    const grid = fitGridToCanvas(config.grid, config.canvas);
    return config.pixelMotion.states.map((state) => {
      const pixels = renderPixelMotionSvg(
        config.pixelMotion,
        grid,
        palette,
        getPixelStateTime(config.pixelMotion, state.id),
      );
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${config.canvas.width} ${config.canvas.height}">${pixels}</svg>`;
      return { state, url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
    });
  }, [config, palette]);
  return (
    <div aria-label="Sequence states" {...stylex.props(studioStyles.pixelStates)}>
      {thumbnails.map(({ state, url }) => (
        <Button
          key={state.id}
          {...stylex.props(
            buttonStyles.base,
            studioStyles.pixelThumbnail,
            state.id === config.pixelMotion.activeStateId && buttonStyles.active,
          )}
          aria-pressed={state.id === config.pixelMotion.activeStateId}
          onClick={() => onSelect(state.id)}
        >
          <img
            src={url}
            style={{ backgroundColor: palette.colors.canvasBg }}
            alt=""
            {...stylex.props(studioStyles.pixelThumbnailImage)}
          />
          <span>{state.name}</span>
          <span {...stylex.props(studioStyles.pixelThumbnailTiming)}>
            Hold {state.holdMs} ms · transition {state.transitionMs} ms
          </span>
        </Button>
      ))}
    </div>
  );
}
