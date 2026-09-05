import * as stylex from '@stylexjs/stylex';
import { Section } from '../components/Section.js';
import { MotionEssentials } from '../panels/MotionPanel.js';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { useWorkspaceConfig, useWorkspacePlayback } from './workspace-contexts.js';
import { PlaybackControls } from './ToolbarSections.js';

export function PrimaryMotionControls() {
  const { config, handlers } = useWorkspaceConfig();
  const { playback } = useWorkspacePlayback();
  return (
    <div id="create-step-motion" {...stylex.props(workspaceStyles.createStepAnchor)}>
      <Section title="Motion" hint="Choose how the creation appears, then whether it keeps moving.">
        <MotionEssentials
          config={config}
          handlers={handlers}
          onLoopModeChange={playback.onLoopModeChange}
          onReplay={playback.onReplay}
          onTestTransition={playback.onTransition}
          entranceControls={<PlaybackControls />}
        />
      </Section>
    </div>
  );
}
