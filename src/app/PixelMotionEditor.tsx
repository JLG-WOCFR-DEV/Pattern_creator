import { useId, useState, useSyncExternalStore, useRef } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import type { ColorRole, GeneratorConfig, PaletteSpec, PixelMotionState } from '../generator/types.js';
import { buttonStyles, inputStyles } from '../styles/components.stylex';
import { studioStyles } from '../styles/studio.stylex';

const COLOR_ROLES: ColorRole[] = ['foreground', 'accentA', 'accentB', 'accentC', 'panelBg', 'panelBgAlt', 'warning'];
import { addPixelState, groupPixelGroups, movePixelGroups, PIXEL_STATE_LIMIT_MESSAGE } from './pixel-authoring.js';
import { clampPixelTiming, PIXEL_MOTION_LIMITS, type PixelTimingField } from '../generator/pixel-motion-limits.js';
import { PixelGrid, type PixelTool } from './PixelGrid.js';
import { PixelTimeline } from './PixelTimeline.js';
import type { ConfigEditLifecycle } from './config-edit-transaction.js';

const subscribeCompact = (notify: () => void) => {
  const media = window.matchMedia('(max-width: 800px)');
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};
const isCompact = () => window.matchMedia('(max-width: 800px)').matches;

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

export function PixelMotionEditor({
  config,
  onChange,
  onClose,
  palette,
  editLifecycle,
  onSelectState,
}: {
  config: GeneratorConfig;
  onChange: (config: GeneratorConfig) => void;
  onClose: () => void;
  palette: PaletteSpec;
  editLifecycle: ConfigEditLifecycle;
  onSelectState: (id: string) => void;
}) {
  const portalRef = useRef<HTMLDivElement>(null);
  const motion = config.pixelMotion;
  const activeState = motion.states.find((state) => state.id === motion.activeStateId) ?? motion.states[0]!;
  const [tool, setTool] = useState<PixelTool>('draw');
  const [colorRole, setColorRole] = useState<ColorRole>('accentA');
  const [selection, setSelectedIds] = useState<string[]>([]);
  const selectedIds = selection.filter((id) => motion.groups.some((group) => group.id === id));

  const [editError, setEditError] = useState('');
  const [zoom, setZoom] = useState(1);
  const compact = useSyncExternalStore(subscribeCompact, isCompact, () => false);
  const commitMotion = (next: GeneratorConfig['pixelMotion']) => onChange(withPixelMotion(config, next));
  const selectState = (id: string) => {
    commitMotion({ ...motion, activeStateId: id });
    onSelectState(id);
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
    <div ref={portalRef} style={{ display: 'contents' }}>
      <Dialog.Root
        open
        disablePointerDismissal
        modal={compact}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <Dialog.Portal container={portalRef}>
          <Dialog.Popup
            aria-label="Pixel motion"
            aria-modal={compact || undefined}
            {...stylex.props(studioStyles.cellPanel, studioStyles.pixelPanel)}
          >
            <div {...stylex.props(studioStyles.pixelTools)}>
              <div {...stylex.props(studioStyles.group)}>
                <Dialog.Title render={<h2 />} {...stylex.props(studioStyles.title)}>
                  Pixel motion
                </Dialog.Title>
                <Dialog.Close aria-label="Close pixel editor" {...stylex.props(buttonStyles.base)}>
                  Done
                </Dialog.Close>
              </div>
              <label {...stylex.props(studioStyles.check)}>
                <input
                  type="checkbox"
                  checked={motion.enabled}
                  onChange={(event) => commitMotion({ ...motion, enabled: event.target.checked })}
                />
                Show pixel composition
              </label>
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
                  {...stylex.props(inputStyles.textInput)}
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
                  {...stylex.props(inputStyles.textInput)}
                >
                  <option value={1}>1×</option>
                  <option value={2}>2×</option>
                  <option value={4}>4×</option>
                </select>
              </label>
            </div>
            <div {...stylex.props(studioStyles.pixelBody)}>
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
                <PixelTimeline config={config} palette={palette} onSelect={selectState} />
                <div {...stylex.props(studioStyles.group)}>
                  <Button {...stylex.props(buttonStyles.base)} disabled={statesFull} onClick={() => addState(false)}>
                    Add state
                  </Button>
                  <Button {...stylex.props(buttonStyles.base)} disabled={statesFull} onClick={() => addState(true)}>
                    Duplicate
                  </Button>
                  <Button
                    {...stylex.props(buttonStyles.base)}
                    disabled={motion.states.length <= 1}
                    onClick={deleteState}
                  >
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
                      onChange={(event) =>
                        updateActiveState({ easing: event.target.value as PixelMotionState['easing'] })
                      }
                      {...stylex.props(inputStyles.textInput)}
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
                      onChange={(event) =>
                        updateActiveState({ stagger: event.target.value as PixelMotionState['stagger'] })
                      }
                      {...stylex.props(inputStyles.textInput)}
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
                      {...stylex.props(inputStyles.textInput)}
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
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
