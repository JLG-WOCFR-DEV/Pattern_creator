import { useMemo } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig, PaletteSpec } from '../../generator/types.js';
import { fitGridToCanvas } from '../../generator/grid.js';
import { getPixelStateTime, renderPixelMotionSvg } from '../../renderers/motion/pixel-sequence.js';
import { buttonStyles } from '../../styles/components.stylex';
import { motionUiStyles } from '../../styles/motion.stylex';
import { PlaybackSlider } from '../components/PlaybackSlider.js';
import { formatSeconds, type MotionClip } from './motion-model.js';

export type TransportProps = {
  config: GeneratorConfig;
  palette: PaletteSpec;
  clip: MotionClip;
  playhead: number;
  isPlaying: boolean;
  isRepeating: boolean;
  reducedMotion: boolean;
  onPlay: () => void;
  onRestart: () => void;
  onRepeat: () => void;
  onScrub: (playhead: number) => void;
  /** Stop playback where it is, without moving the playhead. */
  onStop: () => void;
  onSelectPixelState: (stateId: string) => void;
  onExport: () => void;
};

/** The state track: one thumbnail per Pixel sequence state, above the slider. */
function StateTrack({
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
  }, [config.canvas, config.grid, config.pixelMotion, palette]);
  return (
    <div role="group" aria-label="Sequence states" {...stylex.props(motionUiStyles.stateTrack)}>
      {thumbnails.map(({ state, url }) => {
        const active = state.id === config.pixelMotion.activeStateId;
        return (
          <Button
            key={state.id}
            {...stylex.props(buttonStyles.base, motionUiStyles.stateChip, active && buttonStyles.active)}
            aria-pressed={active}
            onClick={() => onSelect(state.id)}
          >
            <img
              src={url}
              alt=""
              style={{ backgroundColor: palette.colors.canvasBg }}
              {...stylex.props(motionUiStyles.stateChipImage)}
            />
            <span {...stylex.props(motionUiStyles.stateChipText)}>
              <span>{state.name}</span>
              <span {...stylex.props(motionUiStyles.stateChipTiming)}>
                Hold {state.holdMs} ms · transition {state.transitionMs} ms
              </span>
            </span>
          </Button>
        );
      })}
    </div>
  );
}

function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      {playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M7 4.5v15l12-7.5z" />}
    </svg>
  );
}

/**
 * Transport docked under the canvas in Motion mode. One clock for the classic
 * animation and the Pixel sequence; its duration is the exported duration.
 */
export function MotionTransport({
  config,
  palette,
  clip,
  playhead,
  isPlaying,
  isRepeating,
  reducedMotion,
  onPlay,
  onRestart,
  onRepeat,
  onScrub,
  onStop,
  onSelectPixelState,
  onExport,
}: TransportProps) {
  const current = playhead * clip.durationMs;
  const time = `${formatSeconds(current).replace(' s', '')} / ${formatSeconds(clip.durationMs)}`;
  return (
    <section aria-label="Motion transport" {...stylex.props(motionUiStyles.transport)}>
      {clip.kind === 'pixel' && <StateTrack config={config} palette={palette} onSelect={onSelectPixelState} />}
      <div {...stylex.props(motionUiStyles.transportRow)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.ghost, motionUiStyles.transportButton)}
          onClick={onRestart}
          aria-label="Back to start"
          title="Back to start"
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 5h2v14H6zM20 5v14L9 12z" />
          </svg>
        </Button>
        <Button
          {...stylex.props(
            buttonStyles.base,
            buttonStyles.primary,
            motionUiStyles.transportButton,
            motionUiStyles.transportPlay,
          )}
          onClick={onPlay}
          aria-pressed={isPlaying}
          title="Space"
        >
          <PlayIcon playing={isPlaying} />
          {isPlaying ? 'Pause' : 'Play'}
        </Button>
        <div {...stylex.props(motionUiStyles.transportScrub)}>
          <PlaybackSlider
            value={playhead}
            onChange={onScrub}
            onGrab={onStop}
            ariaLabel="Playback position"
            valueText={`${formatSeconds(current)} of ${formatSeconds(clip.durationMs)}`}
          />
          <span aria-hidden="true" {...stylex.props(motionUiStyles.transportTime)}>
            {time}
          </span>
        </div>
        <Button
          {...stylex.props(
            buttonStyles.base,
            buttonStyles.ghost,
            motionUiStyles.transportButton,
            isRepeating && buttonStyles.active,
          )}
          onClick={onRepeat}
          aria-pressed={isRepeating}
          title={clip.kind === 'pixel' ? 'Repeat the sequence' : 'Repeat the clip in previews and exports'}
        >
          Repeat
        </Button>
        <span {...stylex.props(motionUiStyles.transportSpacer)} />
        <Button {...stylex.props(buttonStyles.base, motionUiStyles.transportButton)} onClick={onExport}>
          Export video…
        </Button>
      </div>
      {reducedMotion && (
        <p {...stylex.props(motionUiStyles.transportNote)}>Reduced motion is on: drag the slider to preview frames.</p>
      )}
    </section>
  );
}
