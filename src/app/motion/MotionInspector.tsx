import { useId, type ReactNode } from 'react';
import { Button } from '@base-ui/react/button';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import * as stylex from '@stylexjs/stylex';
import type {
  GeneratorConfig,
  MorphSpringPreset,
  MotionFillMode,
  MotionLoopMode,
  RevealDirection,
  RevealMode,
  TileCycleTransition,
  TransitionMode,
} from '../../generator/types.js';
import { buttonStyles, inputStyles } from '../../styles/components.stylex';
import { motionUiStyles } from '../../styles/motion.stylex';
import { CheckboxInput, NumberInput, SelectInput } from '../components/Inputs.js';
import { applyPlacement, isInstantPlacement } from '../placement.js';
import { remixConfig } from '../remix.js';
import {
  useWorkspaceConfig,
  useWorkspaceExports,
  useWorkspacePlayback,
} from '../workspace-sidebar/workspace-contexts.js';
import { describeMotion, ENTRANCE_RECIPES, hasPixelSequence, LOOP_MODES } from './motion-model.js';
import { PixelSequenceBlock } from './PixelSequenceBlock.js';

const NO_ENTRANCE = 'none';

const FILL_OPTIONS: Array<{ value: MotionFillMode; label: string }> = [
  { value: 'clip', label: 'Clip' },
  { value: 'fade', label: 'Fade' },
  { value: 'scale', label: 'Scale' },
  { value: 'draw', label: 'Draw' },
  { value: 'mixed', label: 'Mixed' },
];

const EASING_OPTIONS: Array<{ value: GeneratorConfig['animation']['easing']; label: string }> = [
  { value: 'linear', label: 'Linear' },
  { value: 'easeOutCubic', label: 'Ease out cubic' },
  { value: 'easeInOutCubic', label: 'Ease in-out cubic' },
  { value: 'easeOutBack', label: 'Ease out back' },
  { value: 'easeInOutBack', label: 'Ease in-out back' },
  { value: 'easeOutElastic', label: 'Ease out elastic' },
  { value: 'easeOutBounce', label: 'Ease out bounce' },
  { value: 'easeInOutExpo', label: 'Ease in-out expo' },
];

const DIRECTION_OPTIONS: Array<{ value: RevealDirection; label: string }> = [
  { value: 'left-to-right', label: 'Left to right' },
  { value: 'right-to-left', label: 'Right to left' },
  { value: 'top-to-bottom', label: 'Top to bottom' },
  { value: 'bottom-to-top', label: 'Bottom to top' },
  { value: 'center-horizontal', label: 'Center horizontally' },
  { value: 'center-vertical', label: 'Center vertically' },
];

const ORDER_OPTIONS = [
  { value: 'linear', label: 'Directional' },
  { value: 'center-out', label: 'Center to outside' },
  { value: 'outside-in', label: 'Outside to center' },
  { value: 'diagonal', label: 'Diagonal' },
  { value: 'spiral', label: 'Spiral' },
  { value: 'columns', label: 'Columns' },
  { value: 'rows', label: 'Rows' },
  { value: 'random', label: 'Random' },
];

const TILE_TRANSITION_OPTIONS: Array<{ value: TileCycleTransition; label: string }> = [
  { value: 'wipe', label: 'Wipe reel' },
  { value: 'morph', label: 'Morph shapes' },
];

const MORPH_SPRING_OPTIONS: Array<{ value: MorphSpringPreset; label: string }> = [
  { value: 'snappy', label: 'Snappy' },
  { value: 'smooth', label: 'Smooth' },
  { value: 'bouncy', label: 'Bouncy' },
];

const TRANSITION_OPTIONS: Array<{ value: TransitionMode; label: string }> = [
  { value: 'grid-reseed', label: 'Grid reseed' },
  { value: 'hard-reindex', label: 'Hard reindex' },
  { value: 'wipeout-racing-cut', label: 'Racing cut' },
  { value: 'terminal-refresh', label: 'Terminal refresh' },
  { value: 'colorway-swap', label: 'Colorway swap' },
  { value: 'depth-parallax-shift', label: 'Depth parallax shift' },
];

function createMotionSeed(): string {
  return `motion-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function Block({ id, title, status, children }: { id: string; title: string; status?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} {...stylex.props(motionUiStyles.block)}>
      <div {...stylex.props(motionUiStyles.blockHeader)}>
        <h2 id={`${id}-title`} {...stylex.props(motionUiStyles.blockTitle)}>
          {title}
        </h2>
        {status && <span {...stylex.props(motionUiStyles.blockStatus)}>{status}</span>}
      </div>
      {children}
    </section>
  );
}

/** Cards backed by a Base UI radio group: arrow keys move, Space selects. */
function ChoiceCards<T extends string>({
  label,
  value,
  options,
  onChange,
  columns = 2,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; hint?: string }>;
  onChange: (value: T) => void;
  columns?: 2 | 3;
}) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      {...stylex.props(motionUiStyles.cards, columns === 3 && motionUiStyles.cardsThree)}
    >
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          title={option.hint}
          {...stylex.props(motionUiStyles.card, option.value === value && motionUiStyles.cardChecked)}
        >
          {option.label}
          {option.hint && columns === 2 && <span {...stylex.props(motionUiStyles.cardHint)}>{option.hint}</span>}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}

function EntranceBlock() {
  const { config, handlers } = useWorkspaceConfig();
  const { playback } = useWorkspacePlayback();
  const instant = isInstantPlacement(config);
  const pixel = hasPixelSequence(config);
  const cell = config.cellAnimation;
  const { updateCellAnimation } = handlers;
  const choose = (value: string) => {
    if (value === NO_ENTRANCE) {
      handlers.commitConfig(applyPlacement(config, 'instant'));
      return;
    }
    handlers.commitConfig({
      ...config,
      motion: {
        ...config.motion,
        placement: 'reveal',
        reveal: { ...config.motion.reveal, recipe: value as RevealMode },
      },
    });
    playback.onReplay();
  };
  const updateReveal = (patch: Partial<GeneratorConfig['motion']['reveal']>) =>
    handlers.updateConfig('motion', { ...config.motion, reveal: { ...config.motion.reveal, ...patch } });
  return (
    <Block
      id="motion-entrance"
      title="Entrance"
      status={pixel ? 'Paused while the pixel sequence plays' : instant ? 'None' : undefined}
    >
      <ChoiceCards
        label="Entrance"
        value={instant ? NO_ENTRANCE : config.motion.reveal.recipe}
        options={[
          { value: NO_ENTRANCE, label: 'None', hint: 'The grid appears at once' },
          ...ENTRANCE_RECIPES.map((recipe) => ({
            value: recipe.value as string,
            label: recipe.label,
            hint: recipe.hint,
          })),
        ]}
        onChange={choose}
      />
      {!instant && (
        <>
          <NumberInput
            label="Intensity"
            value={config.motion.reveal.intensity}
            min={0}
            max={1}
            step={0.05}
            hint="How strong the entrance is: clip depth, fade or scale."
            onChange={(value) => updateReveal({ intensity: value })}
          />
          <SelectInput
            label="Fill style"
            value={config.motion.reveal.fillMode}
            options={FILL_OPTIONS}
            onChange={(value) => updateReveal({ fillMode: value as MotionFillMode })}
          />
          <details {...stylex.props(motionUiStyles.details)}>
            <summary {...stylex.props(motionUiStyles.summaryRow)}>Timing</summary>
            <CheckboxInput
              label="Animate cell backgrounds"
              value={cell.enabled}
              onChange={(value) => updateCellAnimation('enabled', value)}
            />
            <NumberInput
              label="Duration (ms)"
              value={cell.durationMs}
              min={100}
              max={2000}
              step={50}
              onChange={(value) => updateCellAnimation('durationMs', value)}
            />
            <NumberInput
              label="Stagger (ms)"
              value={cell.staggerMs}
              min={0}
              max={200}
              step={5}
              onChange={(value) => updateCellAnimation('staggerMs', value)}
            />
            <SelectInput
              label="Easing"
              value={config.animation.easing}
              options={EASING_OPTIONS}
              onChange={(value) =>
                handlers.updateConfig('animation', {
                  ...config.animation,
                  easing: value as GeneratorConfig['animation']['easing'],
                })
              }
            />
            <SelectInput
              label="Direction"
              value={cell.direction}
              options={[...DIRECTION_OPTIONS, { value: 'random', label: 'Random' }]}
              onChange={(value) => updateCellAnimation('direction', value)}
            />
            {cell.direction === 'random' && (
              <fieldset {...stylex.props(motionUiStyles.details)}>
                <legend>Allowed directions</legend>
                {DIRECTION_OPTIONS.map(({ value, label }) => (
                  <CheckboxInput
                    key={value}
                    label={label}
                    value={cell.randomDirections.includes(value)}
                    onChange={(checked) =>
                      updateCellAnimation(
                        'randomDirections',
                        checked
                          ? [...cell.randomDirections, value]
                          : cell.randomDirections.filter((direction) => direction !== value),
                      )
                    }
                  />
                ))}
              </fieldset>
            )}
            <SelectInput
              label="Order"
              value={cell.staggerMode}
              options={ORDER_OPTIONS}
              onChange={(value) => updateCellAnimation('staggerMode', value)}
            />
            <SelectInput
              label="Cells"
              value={cell.mode}
              options={[
                { value: 'all', label: 'All cells' },
                { value: 'random', label: 'Random cells' },
              ]}
              onChange={(value) => updateCellAnimation('mode', value)}
            />
            {cell.mode === 'random' && (
              <NumberInput
                label="Probability"
                value={cell.randomProbability}
                min={0}
                max={1}
                step={0.05}
                onChange={(value) => updateCellAnimation('randomProbability', value)}
              />
            )}
          </details>
        </>
      )}
    </Block>
  );
}

function LoopBlock() {
  const { config, handlers } = useWorkspaceConfig();
  const { playback } = useWorkspacePlayback();
  const mode = config.animation.mode === 'loop' ? config.motion.loop.mode : 'none';
  const updateLoop = (patch: Partial<GeneratorConfig['motion']['loop']>) =>
    handlers.updateConfig('motion', { ...config.motion, loop: { ...config.motion.loop, ...patch } });
  return (
    <Block
      id="motion-loop"
      title="Loop"
      status={hasPixelSequence(config) ? 'Paused while the pixel sequence plays' : undefined}
    >
      <ChoiceCards<MotionLoopMode>
        label="Loop"
        value={mode}
        options={LOOP_MODES}
        columns={3}
        onChange={(next) => playback.onLoopModeChange(next)}
      />
      <p {...stylex.props(motionUiStyles.note)}>
        {LOOP_MODES.find((item) => item.value === mode)?.hint}. A loop keeps the composition placed and repeats without
        the entrance.
      </p>
      {mode !== 'none' && (
        <>
          {mode === 'tile-cycle' && (
            <SelectInput
              label="Transition"
              value={config.motion.loop.tileTransition ?? 'wipe'}
              options={TILE_TRANSITION_OPTIONS}
              onChange={(value) => updateLoop({ tileTransition: value as TileCycleTransition })}
            />
          )}
          {(mode === 'morph' || (mode === 'tile-cycle' && config.motion.loop.tileTransition === 'morph')) && (
            <SelectInput
              label="Spring"
              value={config.motion.loop.morphSpring ?? 'snappy'}
              options={MORPH_SPRING_OPTIONS}
              onChange={(value) => updateLoop({ morphSpring: value as MorphSpringPreset })}
            />
          )}
          <NumberInput
            label="Intensity"
            value={config.motion.loop.intensity}
            min={0}
            max={1}
            step={0.05}
            hint={
              mode === 'tile-cycle'
                ? 'How many cells cycle and how many motif swaps they make before returning.'
                : mode === 'morph'
                  ? 'How many cells morph and how wide the wave spans across the grid.'
                  : 'How strong the loop moves.'
            }
            onChange={(value) => updateLoop({ intensity: value })}
          />
          <NumberInput
            label="Duration (ms)"
            value={config.motion.loop.durationMs}
            min={1000}
            max={20000}
            step={250}
            onChange={(value) => updateLoop({ durationMs: value })}
          />
        </>
      )}
    </Block>
  );
}

function PreviewToolsBlock() {
  const { config, handlers } = useWorkspaceConfig();
  const { playback } = useWorkspacePlayback();
  return (
    <details id="motion-preview-tools" {...stylex.props(motionUiStyles.block, motionUiStyles.details)}>
      <summary {...stylex.props(motionUiStyles.summaryRow)}>Preview only — not exported</summary>
      <p {...stylex.props(motionUiStyles.note)}>
        These play in the canvas when the seed changes. Exported files never include them.
      </p>
      <SelectInput
        label="Seed change"
        value={config.motion.transition.mode}
        options={TRANSITION_OPTIONS}
        onChange={(value) =>
          handlers.updateConfig('motion', { ...config.motion, transition: { mode: value as TransitionMode } })
        }
      />
      <div {...stylex.props(motionUiStyles.actions)}>
        <Button {...stylex.props(buttonStyles.base)} onClick={playback.onTransition}>
          Preview seed change
        </Button>
        {!hasPixelSequence(config) && (
          <Button
            {...stylex.props(buttonStyles.base, playback.isSlideshow && buttonStyles.active)}
            aria-pressed={playback.isSlideshow}
            onClick={playback.onSlideshow}
          >
            {playback.isSlideshow ? 'Stop slideshow' : 'Slideshow'}
          </Button>
        )}
      </div>
    </details>
  );
}

function MotionSeed() {
  const { config, handlers } = useWorkspaceConfig();
  const { playback } = useWorkspacePlayback();
  const id = useId();
  return (
    <div {...stylex.props(motionUiStyles.seedRow)}>
      <label htmlFor={id} {...stylex.props(motionUiStyles.seedField)}>
        Motion seed
        <input
          id={id}
          type="text"
          value={config.motion.seed}
          onChange={(event) => handlers.updateConfig('motion', { ...config.motion, seed: event.target.value })}
          {...stylex.props(inputStyles.textInput)}
        />
      </label>
      <Button
        {...stylex.props(buttonStyles.base)}
        title="New motion seed: same pattern, different motion"
        onClick={() => handlers.updateConfig('motion', { ...config.motion, seed: createMotionSeed() })}
      >
        New seed
      </Button>
      <Button
        {...stylex.props(buttonStyles.base)}
        title="New motion seed and entrance family"
        onClick={() => {
          handlers.commitConfig(remixConfig(config, 'motion', `${config.seed}|motion|${Date.now()}`));
          playback.onReplay();
        }}
      >
        Remix motion
      </Button>
    </div>
  );
}

/** The Motion mode inspector: every animation setting lives here, and only here. */
export function MotionInspector() {
  const { config, handlers, palette } = useWorkspaceConfig();
  const { playback } = useWorkspacePlayback();
  const { onOpenAnimatedExport } = useWorkspaceExports();
  return (
    <div {...stylex.props(motionUiStyles.inspector)}>
      <div {...stylex.props(motionUiStyles.header)}>
        <p {...stylex.props(motionUiStyles.summary)} aria-live="polite">
          {describeMotion(config)}
        </p>
        {config.iconMode === 'animated' && (
          <p {...stylex.props(motionUiStyles.note)}>
            Live icons are on: they animate once placed, in the preview and the animated SVG. Switch the pack to Still
            in Create to turn them off.
          </p>
        )}
        <MotionSeed />
        <div {...stylex.props(motionUiStyles.actions)}>
          <Button {...stylex.props(buttonStyles.base)} onClick={onOpenAnimatedExport}>
            Export video…
          </Button>
        </div>
      </div>
      <EntranceBlock />
      <LoopBlock />
      <Block
        id="motion-pixel"
        title="Pixel sequence"
        status={
          hasPixelSequence(config) ? 'Playing in the transport' : config.pixelMotion.enabled ? 'Draw to start' : 'Off'
        }
      >
        <PixelSequenceBlock
          config={config}
          palette={palette}
          editLifecycle={handlers.configEdit}
          onChange={handlers.commitConfig}
          onSelectState={playback.onSelectPixelState}
          onReplay={playback.onReplay}
        />
      </Block>
      <PreviewToolsBlock />
    </div>
  );
}
