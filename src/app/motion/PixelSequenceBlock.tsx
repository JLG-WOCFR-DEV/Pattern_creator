import { useId, useRef, useState } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import type {
  ColorRole,
  GeneratorConfig,
  PaletteSpec,
  PixelColorTransition,
  PixelMotionState,
} from '../../generator/types.js';
import { buttonStyles, inputStyles } from '../../styles/components.stylex';
import { motionUiStyles } from '../../styles/motion.stylex';
import { studioStyles } from '../../styles/studio.stylex';

const COLOR_ROLES: ColorRole[] = ['foreground', 'accentA', 'accentB', 'accentC', 'panelBg', 'panelBgAlt', 'warning'];
import { addPixelState, groupPixelGroups, movePixelGroups, PIXEL_STATE_LIMIT_MESSAGE } from '../pixel-authoring.js';
import { clampPixelTiming, PIXEL_MOTION_LIMITS, type PixelTimingField } from '../../generator/pixel-motion-limits.js';
import { PixelGrid, type PixelTool } from '../PixelGrid.js';
import type { ConfigEditLifecycle } from '../config-edit-transaction.js';
import { PixelExamples } from './PixelExamples.js';

let localId = 0;
const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(localId += 1).toString(36)}`;

function withPixelMotion(config: GeneratorConfig, pixelMotion: GeneratorConfig['pixelMotion']): GeneratorConfig {
  return { ...config, pixelMotion };
}

/** Keeps the typed text local and only commits finite, in-range milliseconds to the document. */
function TimingField({
  label,
  field,
  value,
  onCommit,
}: {
  label: string;
  field: PixelTimingField;
  value: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const hintId = useId();
  const { min, max } = PIXEL_MOTION_LIMITS[field];
  const parsed = draft === null || draft.trim() === '' ? Number.NaN : Number(draft);
  const invalid = draft !== null && (!Number.isFinite(parsed) || parsed < min || parsed > max);
  const settle = () => {
    if (draft === null) return;
    const next = clampPixelTiming(field, parsed);
    if (next !== null && next !== value) onCommit(next);
    setDraft(null);
  };
  return (
    <label {...stylex.props(studioStyles.field)}>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={50}
        value={draft ?? value}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? hintId : undefined}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          const next = text.trim() === '' ? Number.NaN : Number(text);
          if (Number.isFinite(next) && next >= min && next <= max) onCommit(Math.round(next));
        }}
        onBlur={settle}
        onKeyDown={(event) => {
          if (event.key === 'Enter') settle();
        }}
        {...stylex.props(inputStyles.textInput)}
      />
      {invalid && (
        <span id={hintId} {...stylex.props(studioStyles.hint)}>
          Allowed range: {min}–{max} ms.
        </span>
      )}
    </label>
  );
}

/**
 * Pixel sequence block of the Motion inspector: drawing, groups and states,
 * inline (no floating panel). The grid takes the inspector width and grows in
 * height instead of scrolling inside the inspector.
 */
export function PixelSequenceBlock({
  config,
  onChange,
  palette,
  editLifecycle,
  onSelectState,
  onReplay,
}: {
  config: GeneratorConfig;
  onChange: (config: GeneratorConfig) => void;
  palette: PaletteSpec;
  editLifecycle: ConfigEditLifecycle;
  onSelectState: (id: string) => void;
  /** Play from the start, unless reduced motion is on. */
  onReplay: () => void;
}) {
  const motion = config.pixelMotion;
  const activeState = motion.states.find((state) => state.id === motion.activeStateId) ?? motion.states[0]!;
  const [tool, setTool] = useState<PixelTool>('draw');
  const [colorRole, setColorRole] = useState<ColorRole>('accentA');
  const [selection, setSelectedIds] = useState<string[]>([]);
  const selectedIds = selection.filter((id) => motion.groups.some((group) => group.id === id));

  const [editError, setEditError] = useState('');
  const [zoom, setZoom] = useState(1);
  const enabledRef = useRef<HTMLInputElement>(null);
  const commitMotion = (next: GeneratorConfig['pixelMotion']) => onChange(withPixelMotion(config, next));
  const selectState = (id: string) => {
    commitMotion({ ...motion, activeStateId: id });
    onSelectState(id);
  };

  const loadExample = (example: GeneratorConfig['pixelMotion']) => {
    setEditError('');
    commitMotion(example);
    onReplay();
    // The example cards disappear with the focused one.
    enabledRef.current?.focus();
  };

  const updateActiveState = (patch: Partial<PixelMotionState>) => {
    commitMotion({
      ...motion,
      states: motion.states.map((state) => (state.id === activeState.id ? { ...state, ...patch } : state)),
    });
  };

  const moveSelected = (dx: number, dy: number) => {
    if (selectedIds.length === 0) return;
    const next = movePixelGroups(motion, activeState.id, selectedIds, dx, dy);
    if (next === motion) {
      setEditError('The selection is already at the edge of the movement range.');
      return;
    }
    setEditError('');
    commitMotion(next);
  };

  const updateSelectedPoses = (patch: Partial<{ visible: boolean; colorRole: ColorRole | undefined }>) => {
    if (selectedIds.length === 0) return;
    updateActiveState({
      poses: activeState.poses.map((pose) => (selectedIds.includes(pose.groupId) ? { ...pose, ...patch } : pose)),
    });
  };

  const recolorSelected = (role: ColorRole) => {
    setColorRole(role);
    if (selectedIds.length === 0) return;
    commitMotion({
      ...motion,
      groups: motion.groups.map((group) =>
        selectedIds.includes(group.id)
          ? { ...group, cells: group.cells.map((cell) => ({ ...cell, colorRole: role })) }
          : group,
      ),
    });
  };

  const groupSelected = () => {
    const result = groupPixelGroups(motion, selectedIds, nextId('pixel-group'));
    if (!result.ok) {
      setEditError(result.error);
      return;
    }
    setEditError('');
    commitMotion(result.motion);
    setSelectedIds([result.motion.groups.at(-1)!.id]);
  };

  const statesFull = motion.states.length >= PIXEL_MOTION_LIMITS.states;
  const addState = (duplicate: boolean) => {
    const id = nextId('state');
    const result = addPixelState(motion, duplicate, id);
    if (!result.ok) {
      setEditError(result.error);
      return;
    }
    setEditError('');
    commitMotion(result.motion);
    onSelectState(id);
  };

  const deleteState = () => {
    if (motion.states.length <= 1) return;
    const states = motion.states.filter((state) => state.id !== activeState.id);
    commitMotion({ ...motion, states, activeStateId: states[0]!.id });
    onSelectState(states[0]!.id);
  };

  const moveState = (direction: -1 | 1) => {
    const index = motion.states.findIndex((state) => state.id === activeState.id);
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= motion.states.length) return;
    const states = [...motion.states];
    [states[index], states[nextIndex]] = [states[nextIndex]!, states[index]!];
    commitMotion({ ...motion, states });
  };

  return (
    <>
      <label {...stylex.props(studioStyles.check)}>
        <input
          ref={enabledRef}
          type="checkbox"
          checked={motion.enabled}
          onChange={(event) => commitMotion({ ...motion, enabled: event.target.checked })}
        />
        Use the pixel sequence
      </label>
      <p {...stylex.props(motionUiStyles.note)}>
        When on and drawn, the transport and every animated export play this sequence instead of the entrance and loop.
      </p>
      {motion.groups.length === 0 && <PixelExamples config={config} palette={palette} onLoad={loadExample} />}
      <div {...stylex.props(motionUiStyles.pixelToolbar)}>
        <div role="toolbar" aria-label="Pixel tools" {...stylex.props(studioStyles.group)}>
          {(['draw', 'erase', 'select', 'pan'] as const).map((item) => (
            <Button
              key={item}
              {...stylex.props(buttonStyles.base, tool === item && buttonStyles.active)}
              aria-pressed={tool === item}
              onClick={() => setTool(item)}
            >
              {item[0]!.toUpperCase() + item.slice(1)}
            </Button>
          ))}
        </div>
        <label {...stylex.props(studioStyles.field)}>
          Color
          <select
            value={colorRole}
            onChange={(event) => recolorSelected(event.target.value as ColorRole)}
            {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
          >
            {COLOR_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
        <label {...stylex.props(studioStyles.field)}>
          Zoom
          <select
            aria-label="Pixel zoom"
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
          >
            <option value={1}>1×</option>
            <option value={2}>2×</option>
            <option value={4}>4×</option>
          </select>
        </label>
      </div>
      <div {...stylex.props(motionUiStyles.details)}>
        <PixelGrid
          config={config}
          palette={palette}
          tool={tool}
          colorRole={colorRole}
          zoom={zoom}
          selectedIds={selectedIds}
          onSelect={setSelectedIds}
          onChange={onChange}
          editLifecycle={editLifecycle}
          nextId={nextId}
          onRefuse={setEditError}
        />
        {motion.groups.length > 0 && (
          <div aria-label="Pixel groups" {...stylex.props(studioStyles.pixelStates)}>
            {motion.groups.map((group) => (
              <Button
                key={group.id}
                {...stylex.props(buttonStyles.base, selectedIds.includes(group.id) && buttonStyles.active)}
                aria-pressed={selectedIds.includes(group.id)}
                onClick={() =>
                  setSelectedIds((ids) =>
                    ids.includes(group.id) ? ids.filter((id) => id !== group.id) : [...ids, group.id],
                  )
                }
              >
                {group.name}
              </Button>
            ))}
          </div>
        )}
        <div {...stylex.props(studioStyles.group)}>
          <Button {...stylex.props(buttonStyles.base)} disabled={selectedIds.length < 2} onClick={groupSelected}>
            Group selected
          </Button>
          <span {...stylex.props(studioStyles.hint)}>{selectedIds.length} selected</span>
        </div>
        {editError && <p role="alert">{editError}</p>}
        <div role="toolbar" aria-label="Move selected group" {...stylex.props(studioStyles.group)}>
          <Button
            {...stylex.props(buttonStyles.base)}
            disabled={!selectedIds.length}
            onClick={() => moveSelected(-1, 0)}
          >
            ←
          </Button>
          <Button
            {...stylex.props(buttonStyles.base)}
            disabled={!selectedIds.length}
            onClick={() => moveSelected(0, -1)}
          >
            ↑
          </Button>
          <Button
            {...stylex.props(buttonStyles.base)}
            disabled={!selectedIds.length}
            onClick={() => moveSelected(0, 1)}
          >
            ↓
          </Button>
          <Button
            {...stylex.props(buttonStyles.base)}
            disabled={!selectedIds.length}
            onClick={() => moveSelected(1, 0)}
          >
            →
          </Button>
          <Button
            {...stylex.props(buttonStyles.base)}
            disabled={!selectedIds.length}
            onClick={() => updateSelectedPoses({ visible: true })}
          >
            Show
          </Button>
          <Button
            {...stylex.props(buttonStyles.base)}
            disabled={!selectedIds.length}
            onClick={() => updateSelectedPoses({ visible: false })}
          >
            Hide
          </Button>
        </div>
        <div {...stylex.props(studioStyles.divider)}>
          <label {...stylex.props(studioStyles.field)}>
            Color change, whole sequence
            <select
              value={motion.colorTransition ?? (motion.groups.length === 0 ? 'fade' : 'cut')}
              onChange={(event) =>
                commitMotion({ ...motion, colorTransition: event.target.value as PixelColorTransition })
              }
              {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
            >
              <option value="fade">Fade during the transition</option>
              <option value="cut">Cut halfway</option>
            </select>
          </label>
          <label {...stylex.props(studioStyles.field)}>
            Active state
            <select
              value={activeState.id}
              onChange={(event) => selectState(event.target.value)}
              {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
            >
              {motion.states.map((state, index) => (
                <option key={state.id} value={state.id}>
                  {index + 1}. {state.name}
                </option>
              ))}
            </select>
          </label>
          <div {...stylex.props(studioStyles.group)}>
            <Button {...stylex.props(buttonStyles.base)} disabled={statesFull} onClick={() => addState(false)}>
              Add state
            </Button>
            <Button {...stylex.props(buttonStyles.base)} disabled={statesFull} onClick={() => addState(true)}>
              Duplicate
            </Button>
            <Button {...stylex.props(buttonStyles.base)} disabled={motion.states.length <= 1} onClick={deleteState}>
              Delete
            </Button>
            <Button {...stylex.props(buttonStyles.base)} onClick={() => moveState(-1)}>
              ← State
            </Button>
            <Button {...stylex.props(buttonStyles.base)} onClick={() => moveState(1)}>
              State →
            </Button>
          </div>
          {statesFull && <p {...stylex.props(studioStyles.hint)}>{PIXEL_STATE_LIMIT_MESSAGE}</p>}
          <label {...stylex.props(studioStyles.field)}>
            State name
            <input
              value={activeState.name}
              onChange={(event) => updateActiveState({ name: event.target.value })}
              {...stylex.props(inputStyles.textInput)}
            />
          </label>
          <div {...stylex.props(studioStyles.pixelTimingGrid)}>
            <TimingField
              key={`hold-${activeState.id}`}
              label="Hold (ms)"
              field="holdMs"
              value={activeState.holdMs}
              onCommit={(holdMs) => updateActiveState({ holdMs })}
            />
            <TimingField
              key={`transition-${activeState.id}`}
              label="Transition (ms)"
              field="transitionMs"
              value={activeState.transitionMs}
              onCommit={(transitionMs) => updateActiveState({ transitionMs })}
            />
            <label {...stylex.props(studioStyles.field)}>
              Easing
              <select
                value={activeState.easing}
                onChange={(event) => updateActiveState({ easing: event.target.value as PixelMotionState['easing'] })}
                {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
              >
                <option value="linear">Linear</option>
                <option value="ease-out">Ease out</option>
                <option value="ease-in-out">Ease in out</option>
              </select>
            </label>
            <label {...stylex.props(studioStyles.field)}>
              Stagger
              <select
                value={activeState.stagger}
                onChange={(event) => updateActiveState({ stagger: event.target.value as PixelMotionState['stagger'] })}
                {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
              >
                <option value="together">Together</option>
                <option value="forward">Forward</option>
                <option value="reverse">Reverse</option>
                <option value="random">Random</option>
              </select>
            </label>
            <label {...stylex.props(studioStyles.field)}>
              Selected state color
              <select
                value={activeState.poses.find((pose) => selectedIds.includes(pose.groupId))?.colorRole ?? ''}
                disabled={!selectedIds.length}
                onChange={(event) =>
                  updateSelectedPoses({ colorRole: (event.target.value || undefined) as ColorRole | undefined })
                }
                {...stylex.props(inputStyles.textInput, inputStyles.nativeSelect)}
              >
                <option value="">Use cell colors</option>
                {COLOR_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>
    </>
  );
}
