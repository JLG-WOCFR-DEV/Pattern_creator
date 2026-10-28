import { useId, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Section } from '../components/Section.js';
import { CheckboxInput, NumberInput, SelectInput } from '../components/Inputs.js';
import { buttonStyles, formControlStyles, inputStyles, motionStyles } from '../../styles/components.stylex';
import type {
  GeneratorConfig,
  MotionConfig,
  MotionFillMode,
  MotionLoopMode,
  RevealMode,
  TransitionMode,
} from '../../generator/types.js';
import { synchronizeLoopMode } from '../motion-authoring.js';
import { motionPhaseFocus, type MotionPhase } from '../motion-phase.js';
import type { ConfigHandlers } from './config-types.js';
import { FILL_OPTIONS, LOOP_OPTIONS, REVEAL_OPTIONS, TRANSITION_OPTIONS } from './motion-options.js';
import { isInstantPlacement } from '../placement.js';
import { loopModeForKeepMoving } from './motion-simple.js';

type MotionTab = 'reveal' | 'loop' | 'transition';
type UpdateMotion = (next: MotionConfig) => void;

const MOTION_TABS: MotionTab[] = ['reveal', 'loop', 'transition'];

const REVEAL_INTENSITY_HINT =
  'How strong the entrance effect is (clip depth, fade, scale). Only applies during Reveal — not continuous loop.';
const LOOP_INTENSITY_HINT =
  'How strong continuous motion is after the frame is placed. Independent of the reveal recipe.';

function createMotionSeed(): string {
  return `motion-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function MotionAction({
  children,
  onClick,
  primary = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      {...stylex.props(buttonStyles.base, primary && buttonStyles.primary, motionStyles.motionAction)}
    >
      {children}
    </button>
  );
}

function MotionSeedControl({ id, motion, onChange }: { id: string; motion: MotionConfig; onChange: UpdateMotion }) {
  return (
    <div {...stylex.props(motionStyles.seedRow)}>
      <label htmlFor={`${id}-seed`} {...stylex.props(motionStyles.seedLabel)}>
        Motion seed
      </label>
      <div {...stylex.props(motionStyles.seedControls)}>
        <input
          id={`${id}-seed`}
          type="text"
          value={motion.seed}
          aria-describedby={`${id}-seed-hint`}
          onChange={(event) => onChange({ ...motion, seed: event.target.value })}
          {...stylex.props(inputStyles.textInput, motionStyles.seedInput)}
        />
        <button
          type="button"
          aria-label="Generate a new motion seed"
          title="Generate a new motion seed"
          onClick={() => onChange({ ...motion, seed: createMotionSeed() })}
          {...stylex.props(buttonStyles.base, motionStyles.seedAction)}
        >
          New seed
        </button>
      </div>
      <span id={`${id}-seed-hint`} {...stylex.props(motionStyles.hint)}>
        Change motion without changing the pattern seed.
      </span>
    </div>
  );
}

function MotionTabs({ id, active, onChange }: { id: string; active: MotionTab; onChange: (tab: MotionTab) => void }) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, tab: MotionTab) => {
    const currentIndex = MOTION_TABS.indexOf(tab);
    let nextIndex: number | undefined;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % MOTION_TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + MOTION_TABS.length) % MOTION_TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = MOTION_TABS.length - 1;
    const next = nextIndex === undefined ? undefined : MOTION_TABS.at(nextIndex);
    if (!next) return;
    event.preventDefault();
    onChange(next);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[id="${id}-${next}-tab"]`)?.focus());
  };

  return (
    <div role="tablist" aria-label="Motion stage" {...stylex.props(motionStyles.tabs)}>
      {MOTION_TABS.map((tab) => (
        <button
          key={tab}
          id={`${id}-${tab}-tab`}
          type="button"
          role="tab"
          aria-selected={active === tab}
          aria-controls={`${id}-${tab}-panel`}
          tabIndex={active === tab ? 0 : -1}
          onClick={() => onChange(tab)}
          onKeyDown={(event) => handleKeyDown(event, tab)}
          {...stylex.props(motionStyles.tab, active === tab && motionStyles.tabActive)}
        >
          {tab === 'reveal' ? 'Reveal' : tab === 'loop' ? 'Loop' : 'Transition'}
        </button>
      ))}
    </div>
  );
}

function AdvancedRevealControls({
  motion,
  onChange,
  advancedReveal,
}: {
  motion: MotionConfig;
  onChange: UpdateMotion;
  advancedReveal: React.ReactNode;
}) {
  const updateReveal = (next: Partial<MotionConfig['reveal']>) =>
    onChange({ ...motion, reveal: { ...motion.reveal, ...next } });
  return (
    <>
      <p {...stylex.props(motionStyles.hint)}>
        Reveal is the one-shot entrance (timeline → Reveal). Loop intensity is under the Loop tab.
      </p>
      <SelectInput
        label="Fill mode"
        value={motion.reveal.fillMode}
        options={FILL_OPTIONS}
        onChange={(value) => updateReveal({ fillMode: value as MotionFillMode })}
      />
      <div {...stylex.props(motionStyles.cellReveal)}>{advancedReveal}</div>
    </>
  );
}

function LoopControls({ motion, onChange }: { motion: MotionConfig; onChange: UpdateMotion }) {
  const updateLoop = (next: Partial<MotionConfig['loop']>) =>
    onChange({ ...motion, loop: { ...motion.loop, ...next } });
  return (
    <>
      {motion.loop.mode === 'none' ? (
        <p {...stylex.props(motionStyles.emptyHint)}>
          Enable Keep moving in Motion essentials (or jump to Loop on the timeline) to tune continuous motion.
        </p>
      ) : (
        <>
          <p {...stylex.props(motionStyles.hint)}>
            {motion.loop.mode === 'tile-cycle'
              ? 'Occupied cells take turns wiping to another motif and color, then back. Pinned cells stay put.'
              : 'Continuous motion after the placed frame. Independent of the reveal recipe.'}
          </p>
          <NumberInput
            label="Loop intensity"
            value={motion.loop.intensity}
            min={0}
            max={1}
            step={0.05}
            hint={
              motion.loop.mode === 'tile-cycle'
                ? 'How many cells cycle and how many motif swaps they make before returning.'
                : LOOP_INTENSITY_HINT
            }
            onChange={(value) => updateLoop({ intensity: value })}
          />
          <NumberInput
            label="Duration (ms)"
            value={motion.loop.durationMs}
            min={1000}
            max={20000}
            step={250}
            onChange={(value) => updateLoop({ durationMs: value })}
          />
        </>
      )}
    </>
  );
}

function TransitionControls({ motion, onChange }: { motion: MotionConfig; onChange: UpdateMotion }) {
  return (
    <>
      <SelectInput
        label="Change style"
        value={motion.transition.mode}
        options={TRANSITION_OPTIONS}
        onChange={(value) =>
          onChange({ ...motion, transition: { ...motion.transition, mode: value as TransitionMode } })
        }
      />
      <p {...stylex.props(motionStyles.emptyHint)}>Used when the current pattern is replaced or regenerated.</p>
    </>
  );
}

export interface MotionAuthoringProps {
  entranceControls?: React.ReactNode;
  config: GeneratorConfig;
  handlers: Pick<ConfigHandlers, 'commitConfig' | 'updateConfig'>;
  /** Active Create timeline phase — emphasizes reveal vs loop groups. */
  phase?: MotionPhase;
  onLoopModeChange?: (mode: MotionLoopMode) => void;
  onReplay?: () => void;
  onTestTransition?: () => void;
}

interface MotionPanelProps extends MotionAuthoringProps {
  advancedReveal: React.ReactNode;
}

function commitLoopMode({ config, handlers, onLoopModeChange }: MotionAuthoringProps, mode: MotionLoopMode) {
  if (onLoopModeChange) {
    onLoopModeChange(mode);
    return;
  }
  handlers.commitConfig(synchronizeLoopMode(config, mode));
}

/**
 * The concise Motion controls. It intentionally has no Section wrapper so
 * callers can place it in the primary Create flow, outside advanced details.
 */
export function MotionEssentials({
  config,
  handlers,
  phase,
  onLoopModeChange,
  onReplay,
  onTestTransition,
  entranceControls,
}: MotionAuthoringProps) {
  const updateMotion: UpdateMotion = (next) => handlers.updateConfig('motion', next);
  const updateReveal = (next: Partial<MotionConfig['reveal']>) =>
    updateMotion({ ...config.motion, reveal: { ...config.motion.reveal, ...next } });
  const keepMoving = config.animation.mode === 'loop' && config.motion.loop.mode !== 'none';
  const instant = isInstantPlacement(config);
  const setLoopMode = (mode: MotionLoopMode) => commitLoopMode({ config, handlers, onLoopModeChange }, mode);
  const focus = phase ? motionPhaseFocus(phase) : null;

  return (
    <div aria-label="Motion essentials" {...stylex.props(motionStyles.essentials)}>
      <div {...stylex.props(formControlStyles.phaseGroup, focus === 'reveal' && formControlStyles.phaseGroupActive)}>
        <span {...stylex.props(formControlStyles.phaseGroupLabel)}>Entrance</span>
        {instant ? (
          <p {...stylex.props(motionStyles.hint)}>
            Appear is Instant — the grid pops in together. Switch Appear to Stagger to choose a recipe.
          </p>
        ) : (
          <>
            <SelectInput
              label="Recipe"
              value={config.motion.reveal.recipe}
              options={REVEAL_OPTIONS}
              onChange={(value) => {
                updateReveal({ recipe: value as RevealMode });
                onReplay?.();
              }}
            />
            <NumberInput
              label="Reveal intensity"
              value={config.motion.reveal.intensity}
              min={0}
              max={1}
              step={0.05}
              hint={REVEAL_INTENSITY_HINT}
              onChange={(value) => updateReveal({ intensity: value })}
            />
          </>
        )}
        {entranceControls}
      </div>
      <div {...stylex.props(formControlStyles.phaseGroup, focus === 'loop' && formControlStyles.phaseGroupActive)}>
        <span {...stylex.props(formControlStyles.phaseGroupLabel)}>Continuous motion</span>
        <CheckboxInput
          label="Keep moving"
          value={keepMoving}
          onChange={(next) => setLoopMode(loopModeForKeepMoving(config.motion, next))}
        />
        {keepMoving && (
          <SelectInput
            label="Motion mode"
            value={config.motion.loop.mode}
            options={LOOP_OPTIONS.filter((option) => option.value !== 'none')}
            onChange={(value) => setLoopMode(value as MotionLoopMode)}
          />
        )}
      </div>
      <details>
        <summary>Transition preview</summary>
        <MotionAction onClick={onTestTransition}>Test transition</MotionAction>
      </details>
    </div>
  );
}

export function MotionPanel({ config, handlers, advancedReveal }: MotionPanelProps) {
  const [activeTab, setActiveTab] = useState<MotionTab>('reveal');
  const id = useId();
  const updateMotion: UpdateMotion = (next) => handlers.updateConfig('motion', next);
  return (
    <Section title="Motion details" hint="Fine-tune reveal, continuous motion, and transitions" startOpen={false}>
      <MotionSeedControl id={id} motion={config.motion} onChange={updateMotion} />
      <MotionTabs id={id} active={activeTab} onChange={setActiveTab} />
      <div
        id={`${id}-reveal-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-reveal-tab`}
        hidden={activeTab !== 'reveal'}
        {...stylex.props(motionStyles.tabPanel)}
      >
        <AdvancedRevealControls motion={config.motion} onChange={updateMotion} advancedReveal={advancedReveal} />
      </div>
      <div
        id={`${id}-loop-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-loop-tab`}
        hidden={activeTab !== 'loop'}
        {...stylex.props(motionStyles.tabPanel)}
      >
        <LoopControls motion={config.motion} onChange={updateMotion} />
      </div>
      <div
        id={`${id}-transition-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-transition-tab`}
        hidden={activeTab !== 'transition'}
        {...stylex.props(motionStyles.tabPanel)}
      >
        <TransitionControls motion={config.motion} onChange={updateMotion} />
      </div>
    </Section>
  );
}
