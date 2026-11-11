import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles } from '../../styles/components.stylex';
import { motionUiStyles } from '../../styles/motion.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { useWorkspaceConfig, useWorkspacePlayback } from '../workspace-sidebar/workspace-contexts.js';
import { describeMotion } from './motion-model.js';

/** Create keeps a single Motion line: what plays, a play button, and the way into Motion mode. */
export function MotionSummary({ onEditMotion }: { onEditMotion: () => void }) {
  const { config } = useWorkspaceConfig();
  const { playback } = useWorkspacePlayback();
  return (
    <section
      id="create-step-motion"
      aria-labelledby="create-motion-label"
      {...stylex.props(motionUiStyles.createRow, workspaceStyles.createStepAnchor)}
    >
      <span id="create-motion-label" {...stylex.props(motionUiStyles.createLabel)}>
        Motion
      </span>
      <div {...stylex.props(motionUiStyles.createLine)}>
        <p {...stylex.props(motionUiStyles.createSummary)}>{describeMotion(config)}</p>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.ghost, playback.isPlaying && buttonStyles.active)}
          aria-pressed={playback.isPlaying}
          onClick={playback.onPlay}
          title="Space"
        >
          {playback.isPlaying ? 'Pause motion' : 'Play motion'}
        </Button>
        <Button {...stylex.props(buttonStyles.base)} onClick={onEditMotion} title="M">
          Edit motion
        </Button>
      </div>
    </section>
  );
}
