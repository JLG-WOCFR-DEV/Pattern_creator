import * as stylex from '@stylexjs/stylex';
import { Section } from '../components/Section.js';
import { formControlStyles } from '../../styles/components.stylex';
import { MotionEssentials } from '../panels/MotionPanel.js';
import { MOTION_PHASE_ITEMS, motionPhaseHelp, resolveMotionPhase, type MotionPhase } from '../motion-phase.js';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { applyPlacement, isInstantPlacement } from '../placement.js';
import { useWorkspaceConfig, useWorkspacePlayback } from './workspace-contexts.js';

export function PrimaryMotionControls() {
  const { config, handlers } = useWorkspaceConfig();
  const { animationProgress, playback, setAnimationProgress, setIsPlaying, stopPlayback } = useWorkspacePlayback();
  const phase = resolveMotionPhase(config, animationProgress);

  const jumpToPhase = (target: MotionPhase) => {
    if (target === 'reveal') {
      if (isInstantPlacement(config)) {
        handlers.commitConfig(applyPlacement(config, 'reveal'));
      }
      stopPlayback();
      setAnimationProgress(0);
      setIsPlaying(true);
      return;
    }
    if (target === 'hold') {
      stopPlayback();
      setIsPlaying(false);
      setAnimationProgress(1);
      return;
    }
    // Loop: enable continuous motion (atomic with animation.mode) on a placed frame.
    if (config.motion.loop.mode === 'none') {
      playback.onLoopModeChange('breathe');
    } else if (config.animation.mode !== 'loop') {
      playback.onLoopModeChange(config.motion.loop.mode);
    }
    stopPlayback();
    setIsPlaying(false);
    setAnimationProgress(1);
  };

  return (
    <div id="create-step-motion" {...stylex.props(workspaceStyles.createStepAnchor)}>
      <Section
        title="Motion"
        hint="Appear (Instant / Stagger) is above. Recipe is stagger-only; Keep moving is continuous."
      >
        <div role="group" aria-label="Motion timeline" {...stylex.props(workspaceStyles.motionTimeline)}>
          {MOTION_PHASE_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.title}
              aria-pressed={phase === item.id}
              onClick={() => jumpToPhase(item.id)}
              {...stylex.props(
                workspaceStyles.motionPhase,
                workspaceStyles.motionPhaseButton,
                phase === item.id && workspaceStyles.motionPhaseActive,
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p {...stylex.props(formControlStyles.phaseHelp)} role="status">
          {motionPhaseHelp(phase, config)}
        </p>
        <MotionEssentials
          config={config}
          handlers={handlers}
          phase={phase}
          onLoopModeChange={playback.onLoopModeChange}
          onReplay={playback.onReplay}
          onTestTransition={playback.onTransition}
        />
      </Section>
    </div>
  );
}
