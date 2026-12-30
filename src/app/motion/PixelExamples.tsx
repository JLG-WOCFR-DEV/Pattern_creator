import { useMemo } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig, PaletteSpec, PixelMotionConfig } from '../../generator/types.js';
import { buttonStyles } from '../../styles/components.stylex';
import { motionUiStyles } from '../../styles/motion.stylex';
import { PIXEL_EXAMPLES } from '../pixel-examples.js';
import { pixelStateThumbnail } from './pixel-thumbnail.js';

/** Ready-made sequences, shown while there is nothing drawn to lose. */
export function PixelExamples({
  config,
  palette,
  onLoad,
}: {
  config: GeneratorConfig;
  palette: PaletteSpec;
  onLoad: (motion: PixelMotionConfig) => void;
}) {
  const { canvas, grid } = config;
  const examples = useMemo(
    () =>
      PIXEL_EXAMPLES.map((example) => {
        const motion = example.build(grid);
        // The second state is the most telling one: the first can be a closed shape.
        return {
          ...example,
          motion,
          url: pixelStateThumbnail({ canvas, grid }, motion, palette, motion.states[1]!.id),
        };
      }),
    [canvas, grid, palette],
  );
  return (
    <div role="group" aria-labelledby="pixel-examples-title" {...stylex.props(motionUiStyles.details)}>
      <span id="pixel-examples-title" {...stylex.props(motionUiStyles.createLabel)}>
        Start from an example
      </span>
      <div {...stylex.props(motionUiStyles.cards)}>
        {examples.map(({ id, name, hint, motion, url }) => (
          <Button
            key={id}
            {...stylex.props(buttonStyles.base, motionUiStyles.exampleCard)}
            onClick={() => onLoad(motion)}
          >
            <img
              src={url}
              alt=""
              style={{ backgroundColor: palette.colors.canvasBg }}
              {...stylex.props(motionUiStyles.exampleImage)}
            />
            <span>{name}</span>
            <span {...stylex.props(motionUiStyles.cardHint)}>{hint}</span>
          </Button>
        ))}
      </div>
      <p {...stylex.props(motionUiStyles.note)}>
        Every part stays editable, and Undo removes it. Or draw your own below.
      </p>
    </div>
  );
}
