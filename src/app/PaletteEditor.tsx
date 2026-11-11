import { useMemo, useState } from 'react';
import { useCollectionRefresh } from './hooks/useCollectionRefresh.js';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import type { PaletteSpec, ColorRole } from '../generator/types.js';
import {
  getAllPalettes,
  isBuiltInPalette,
  addCustomPalette,
  updateCustomPalette,
  deleteCustomPalette,
  resetCustomPalettes,
  duplicatePalette,
  createEmptyPalette,
} from '../palettes/palette-manager.js';
import { checkPaletteContrast, formatContrast } from '../utils/contrast.js';
import { applyColorInputValue, toColorInputValue } from '../utils/color-input.js';
import { paletteEditorStyles, buttonStyles, inputStyles, panelStyles } from '../styles/components.stylex';

const COLOR_ROLES: { role: ColorRole; label: string }[] = [
  { role: 'canvasBg', label: 'Canvas Background' },
  { role: 'panelBg', label: 'Panel Background' },
  { role: 'panelBgAlt', label: 'Panel Background Alt' },
  { role: 'foreground', label: 'Foreground' },
  { role: 'mutedText', label: 'Muted Text' },
  { role: 'accentA', label: 'Accent A' },
  { role: 'accentB', label: 'Accent B' },
  { role: 'accentC', label: 'Accent C' },
  { role: 'warning', label: 'Warning' },
  { role: 'line', label: 'Line' },
  { role: 'shadow', label: 'Shadow' },
  { role: 'glow', label: 'Glow' },
];

const PREVIEW_COLOR_ROLES: ColorRole[] = [
  'canvasBg',
  'panelBg',
  'panelBgAlt',
  'foreground',
  'accentA',
  'accentB',
  'accentC',
  'warning',
];

interface PaletteEditorProps {
  activePaletteId: string;
  activePalette?: PaletteSpec;
  onSelect: (id: string) => void;
  onChange: (palette?: PaletteSpec) => void;
  onClose: () => void;
}

export function PaletteEditor({ activePaletteId, activePalette, onSelect, onChange, onClose }: PaletteEditorProps) {
  const [selectedId, setSelectedId] = useState(activePaletteId);
  const [palettes, setPalettes] = useState(() => {
    const library = getAllPalettes();
    if (!activePalette) return library;
    return library.some((palette) => palette.id === activePalette.id)
      ? library.map((palette) => (palette.id === activePalette.id ? { ...palette, ...activePalette } : palette))
      : [...library, { ...activePalette, isBuiltIn: false }];
  });

  useCollectionRefresh('palettes', () => setPalettes(getAllPalettes()));

  const selectedPalette = useMemo(() => {
    return palettes.find((p) => p.id === selectedId) ?? (palettes[0] as PaletteSpec);
  }, [palettes, selectedId]);

  const isBuiltIn = isBuiltInPalette(selectedPalette.id);

  const triggerRefresh = (palette?: PaletteSpec) => {
    setPalettes(getAllPalettes());
    onChange(palette);
  };

  const handleSelect = (id: string) => {
    setSelectedId(id);
    onSelect(id);
  };

  const handleColorChange = (role: ColorRole, value: string) => {
    if (isBuiltIn) return;
    const updated: PaletteSpec = {
      ...selectedPalette,
      colors: { ...selectedPalette.colors, [role]: value },
    };
    if (!updateCustomPalette(updated)) return;
    triggerRefresh(updated);
  };

  const handleNameChange = (name: string) => {
    if (isBuiltIn) return;
    const updated: PaletteSpec = { ...selectedPalette, name };
    if (!updateCustomPalette(updated)) return;
    triggerRefresh(updated);
  };

  /** Apply brand kit colors to the live scene — auto-duplicate built-ins. */
  const handleDuplicate = () => {
    const copy = duplicatePalette(selectedPalette);
    if (!addCustomPalette(copy)) return;
    triggerRefresh();
    handleSelect(copy.id);
  };

  const handleNew = () => {
    const palette = createEmptyPalette();
    if (!addCustomPalette(palette)) return;
    triggerRefresh();
    handleSelect(palette.id);
  };

  const handleDelete = () => {
    if (isBuiltIn) return;
    if (!deleteCustomPalette(selectedPalette.id)) return;
    const remaining = getAllPalettes();
    const nextId = remaining[0]?.id ?? 'monochrome';
    triggerRefresh();
    handleSelect(nextId);
  };

  const handleReset = () => {
    if (!window.confirm('Delete all custom palettes? This cannot be undone.')) return;
    if (!resetCustomPalettes()) return;
    triggerRefresh();
    handleSelect('monochrome');
  };

  return (
    <div {...stylex.props(paletteEditorStyles.container)}>
      <div {...stylex.props(paletteEditorStyles.editor)}>
        <div {...stylex.props(paletteEditorStyles.header)}>
          <h2 {...stylex.props(paletteEditorStyles.title)}>Palette Editor</h2>
          <Button {...stylex.props(buttonStyles.base)} onClick={onClose}>
            Back to Create
          </Button>
        </div>

        <div {...stylex.props(paletteEditorStyles.layout)}>
          <div {...stylex.props(paletteEditorStyles.list)}>
            <div {...stylex.props(paletteEditorStyles.listActions)}>
              <Button {...stylex.props(buttonStyles.base)} onClick={handleNew}>
                New
              </Button>
              <Button {...stylex.props(buttonStyles.base)} onClick={handleReset}>
                Reset All
              </Button>
            </div>
            <div role="listbox" aria-label="Palettes" {...stylex.props(paletteEditorStyles.listOptions)}>
              {palettes.map((palette) => {
                const isSelected = palette.id === selectedId;
                return (
                  <Button
                    key={palette.id}
                    {...stylex.props(paletteEditorStyles.listItem, isSelected && paletteEditorStyles.listItemSelected)}
                    onClick={() => handleSelect(palette.id)}
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    onKeyDown={(event) => {
                      const index = palettes.findIndex((item) => item.id === palette.id);
                      const nextIndex =
                        event.key === 'Home'
                          ? 0
                          : event.key === 'End'
                            ? palettes.length - 1
                            : ['ArrowDown', 'ArrowRight'].includes(event.key)
                              ? (index + 1) % palettes.length
                              : ['ArrowUp', 'ArrowLeft'].includes(event.key)
                                ? (index - 1 + palettes.length) % palettes.length
                                : -1;
                      if (nextIndex < 0) return;
                      event.preventDefault();
                      handleSelect(palettes[nextIndex]!.id);
                      const list = event.currentTarget.closest('[role="listbox"]');
                      list?.querySelectorAll<HTMLElement>('[role="option"]')[nextIndex]?.focus();
                    }}
                  >
                    <div {...stylex.props(paletteEditorStyles.listPreview)}>
                      {PREVIEW_COLOR_ROLES.map((role) => (
                        <div
                          key={role}
                          {...stylex.props(paletteEditorStyles.listSwatch)}
                          style={{ backgroundColor: palette.colors[role] }}
                        />
                      ))}
                    </div>
                    <div {...stylex.props(paletteEditorStyles.listInfo)}>
                      <span {...stylex.props(paletteEditorStyles.listName)}>{palette.name}</span>
                      <span {...stylex.props(paletteEditorStyles.listBadge)}>
                        {palette.isBuiltIn ? 'built-in' : 'custom'}
                      </span>
                    </div>
                  </Button>
                );
              })}
            </div>
          </div>

          <div {...stylex.props(paletteEditorStyles.form)}>
            <div {...stylex.props(paletteEditorStyles.formHeader)}>
              <div {...stylex.props(panelStyles.controlRow)}>
                <label htmlFor="palette-name" {...stylex.props(panelStyles.controlLabel)}>
                  Name
                </label>
                <PaletteDraftInput
                  key={`${selectedId}-name-${selectedPalette.name}`}
                  id="palette-name"
                  type="text"
                  value={selectedPalette.name}
                  disabled={isBuiltIn}
                  onCommit={handleNameChange}
                />
              </div>
              <div {...stylex.props(paletteEditorStyles.formActions)}>
                <Button {...stylex.props(buttonStyles.base)} onClick={handleDuplicate}>
                  Duplicate
                </Button>
                {!isBuiltIn && (
                  <Button {...stylex.props(buttonStyles.base)} onClick={handleDelete}>
                    Delete
                  </Button>
                )}
              </div>
            </div>

            {isBuiltIn && (
              <div {...stylex.props(paletteEditorStyles.builtinNotice)}>
                Built-in palettes cannot be edited directly. Click Duplicate to create a custom copy.
              </div>
            )}

            <div {...stylex.props(paletteEditorStyles.colorGrid)}>
              {COLOR_ROLES.map(({ role, label }) => (
                <div key={role} {...stylex.props(paletteEditorStyles.colorRow)}>
                  <label htmlFor={`palette-${role}-value`} {...stylex.props(paletteEditorStyles.colorLabel)}>
                    {label}
                  </label>
                  <div {...stylex.props(paletteEditorStyles.colorInput)}>
                    <input
                      type="color"
                      aria-label={`${label} color picker`}
                      value={toColorInputValue(selectedPalette.colors[role])}
                      disabled={isBuiltIn}
                      onChange={(e) =>
                        handleColorChange(role, applyColorInputValue(e.target.value, selectedPalette.colors[role]))
                      }
                    />
                    <PaletteDraftInput
                      key={`${selectedId}-${role}-${selectedPalette.colors[role]}`}
                      id={`palette-${role}-value`}
                      type="text"
                      value={selectedPalette.colors[role]}
                      disabled={isBuiltIn}
                      color
                      onCommit={(value) => handleColorChange(role, value)}
                    />
                  </div>
                </div>
              ))}
            </div>

            <ContrastCheck colors={selectedPalette.colors} />
          </div>
        </div>
      </div>
    </div>
  );
}

function PaletteDraftInput({
  id,
  value,
  disabled,
  onCommit,
  color = false,
}: {
  id: string;
  value: string;
  disabled: boolean;
  onCommit: (value: string) => void;
  color?: boolean;
  type?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState('');
  const commit = () => {
    if (draft === value) return;
    const next = draft.trim();
    if (color && !/^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/iu.test(next)) {
      setError('Use a hex color: #RGB, #RRGGBB or #RRGGBBAA.');
      return;
    }
    if (!next) {
      setError('Enter a palette name.');
      return;
    }
    setError('');
    onCommit(next);
  };
  return (
    <div>
      <input
        id={id}
        type="text"
        value={draft}
        disabled={disabled}
        spellCheck={false}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => {
          setDraft(event.target.value);
          setError('');
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            commit();
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            setDraft(value);
            setError('');
          }
        }}
        {...stylex.props(inputStyles.textInput)}
      />
      {error && (
        <span id={`${id}-error`} role="alert" {...stylex.props(paletteEditorStyles.contrastItemCritical)}>
          {error}
        </span>
      )}
    </div>
  );
}

function ContrastCheck({ colors }: { colors: PaletteSpec['colors'] }) {
  const { text, ui } = useMemo(() => checkPaletteContrast(colors), [colors]);
  const issues = [...text, ...ui];

  if (issues.length === 0) {
    return (
      <div {...stylex.props(paletteEditorStyles.contrast, paletteEditorStyles.contrastOk)}>
        All foreground/background pairs meet WCAG contrast thresholds.
      </div>
    );
  }

  return (
    <div {...stylex.props(paletteEditorStyles.contrast)}>
      <div {...stylex.props(paletteEditorStyles.contrastTitle)}>Contrast Issues</div>
      <div {...stylex.props(paletteEditorStyles.contrastList)}>
        {issues.map((pair) => {
          const isCritical = pair.ratio < 3;
          return (
            <div
              key={`${pair.foregroundValue}-${pair.backgroundValue}`}
              {...stylex.props(
                paletteEditorStyles.contrastItem,
                isCritical ? paletteEditorStyles.contrastItemCritical : paletteEditorStyles.contrastItemWarning,
              )}
            >
              <div
                {...stylex.props(paletteEditorStyles.contrastPreview)}
                style={{ backgroundColor: pair.backgroundValue, color: pair.foregroundValue }}
              >
                <span>Aa</span>
              </div>
              <div {...stylex.props(paletteEditorStyles.contrastInfo)}>
                <span {...stylex.props(paletteEditorStyles.contrastPair)}>
                  {pair.foregroundLabel} on {pair.backgroundLabel}
                </span>
                <span {...stylex.props(paletteEditorStyles.contrastRatio)}>
                  {formatContrast(pair.ratio)} {isCritical ? '(invisible)' : '(low)'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
