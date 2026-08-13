import { useMemo, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import type { GeneratorConfig, PaletteSpec, ColorRole } from '../generator/types.js';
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
import { BrandKit } from './BrandKit.js';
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
  onSelect: (id: string) => void;
  onChange: () => void;
  onClose: () => void;
  /** Live scene config for brand pack PNG export. */
  sceneConfig?: GeneratorConfig;
}

export function PaletteEditor({ activePaletteId, onSelect, onChange, onClose, sceneConfig }: PaletteEditorProps) {
  const [selectedId, setSelectedId] = useState(activePaletteId);
  const [palettes, setPalettes] = useState(() => getAllPalettes());

  const selectedPalette = useMemo(() => {
    return palettes.find((p) => p.id === selectedId) ?? (palettes[0] as PaletteSpec);
  }, [palettes, selectedId]);

  const isBuiltIn = isBuiltInPalette(selectedPalette.id);

  const triggerRefresh = () => {
    setPalettes(getAllPalettes());
    onChange();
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
    updateCustomPalette(updated);
    triggerRefresh();
  };

  const handleNameChange = (name: string) => {
    if (isBuiltIn) return;
    const updated: PaletteSpec = { ...selectedPalette, name };
    updateCustomPalette(updated);
    triggerRefresh();
  };

  /** Apply brand kit colors to the live scene — auto-duplicate built-ins. */
  const handleBrandPaletteApply = (applied: PaletteSpec) => {
    if (isBuiltIn) {
      const copy = duplicatePalette(selectedPalette);
      const saved: PaletteSpec = {
        ...copy,
        colors: { ...applied.colors },
      };
      addCustomPalette(saved);
      triggerRefresh();
      handleSelect(saved.id);
      return;
    }
    updateCustomPalette({ ...selectedPalette, colors: { ...applied.colors } });
    triggerRefresh();
    handleSelect(selectedPalette.id);
  };

  const handleDuplicate = () => {
    const copy = duplicatePalette(selectedPalette);
    addCustomPalette(copy);
    triggerRefresh();
    handleSelect(copy.id);
  };

  const handleNew = () => {
    const palette = createEmptyPalette();
    addCustomPalette(palette);
    triggerRefresh();
    handleSelect(palette.id);
  };

  const handleDelete = () => {
    if (isBuiltIn) return;
    deleteCustomPalette(selectedPalette.id);
    const remaining = getAllPalettes();
    const nextId = remaining[0]?.id ?? 'monochrome';
    triggerRefresh();
    handleSelect(nextId);
  };

  const handleReset = () => {
    if (!window.confirm('Delete all custom palettes? This cannot be undone.')) return;
    resetCustomPalettes();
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
            {palettes.map((palette) => {
              const isSelected = palette.id === selectedId;
              return (
                <Button
                  key={palette.id}
                  {...stylex.props(paletteEditorStyles.listItem, isSelected && paletteEditorStyles.listItemSelected)}
                  onClick={() => handleSelect(palette.id)}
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

          <div {...stylex.props(paletteEditorStyles.form)}>
            <div {...stylex.props(paletteEditorStyles.formHeader)}>
              <div {...stylex.props(panelStyles.controlRow)}>
                <label {...stylex.props(panelStyles.controlLabel)}>Name</label>
                <input
                  type="text"
                  value={selectedPalette.name}
                  disabled={isBuiltIn}
                  onChange={(e) => handleNameChange(e.target.value)}
                  {...stylex.props(inputStyles.textInput)}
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

            <BrandKit
              palette={selectedPalette}
              canApplyPalette={!isBuiltIn}
              onApplyPalette={handleBrandPaletteApply}
              sceneConfig={sceneConfig}
            />

            <div {...stylex.props(paletteEditorStyles.colorGrid)}>
              {COLOR_ROLES.map(({ role, label }) => (
                <div key={role} {...stylex.props(paletteEditorStyles.colorRow)}>
                  <label {...stylex.props(paletteEditorStyles.colorLabel)}>{label}</label>
                  <div {...stylex.props(paletteEditorStyles.colorInput)}>
                    <input
                      type="color"
                      aria-label={label}
                      value={selectedPalette.colors[role]}
                      disabled={isBuiltIn}
                      onChange={(e) => handleColorChange(role, e.target.value)}
                    />
                    <input
                      type="text"
                      value={selectedPalette.colors[role]}
                      disabled={isBuiltIn}
                      onChange={(e) => handleColorChange(role, e.target.value)}
                      {...stylex.props(inputStyles.textInput)}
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
