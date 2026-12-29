import type { Dispatch, SetStateAction } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig } from '../../generator/types.js';
import type { StoredPalette } from '../../palettes/palette-manager.js';
import { buttonStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { COMPOSITIONS, isCompositionKind } from '../../generator/composition.js';
import { ATMOSPHERE_RECIPES, type AtmosphereId } from '../atmosphere.js';
import { FormSelect } from '../components/FormSelect.js';
import { FormSlider } from '../components/FormSlider.js';
import { MATERIAL_RECIPES, type MaterialRecipeId } from '../materials.js';
import { MASK_RECIPES, type MaskRecipeId } from '../masks.js';
import type { ConfigHandlers } from '../panels/config-types.js';
import { REMIX_OPTIONS, type RemixKind } from '../remix.js';
import type { SeedHistoryEntry } from '../seed-history.js';
import type { UsagePreset } from '../usage-presets.js';

function seedIndexFromKey(key: string, current: number, length: number): number | null {
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  const delta = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 0;
  return delta === 0 ? null : Math.min(length - 1, Math.max(0, current + delta));
}

const EVEN_COMPOSITION = {
  id: 'even',
  name: 'Even',
  description: 'Motifs spread evenly over the whole canvas.',
};
const COMPOSITION_RECIPES = [
  EVEN_COMPOSITION,
  ...COMPOSITIONS.map(({ id, label, description }) => ({ id, name: label, description })),
];

/** An explicit choice replaces positions kept by the Placement lock, as unchecking it does. */
function withComposition(config: GeneratorConfig, id: string): GeneratorConfig {
  return {
    ...config,
    composition: isCompositionKind(id) ? id : undefined,
    lockedPlacements: undefined,
    lockedTextPlacements: undefined,
  };
}

type QuickStartCraftProps = {
  config: GeneratorConfig;
  handlers: ConfigHandlers;
  palettes: StoredPalette[];
  craftOpen: boolean;
  setCraftOpen: Dispatch<SetStateAction<boolean>>;
  flatPreview: boolean;
  toggleFlatPreview: () => void;
  atmosphereChip: AtmosphereId | 'custom';
  setAtmosphere: (id: AtmosphereId) => void;
  materialId: MaterialRecipeId;
  setMaterial: (id: MaterialRecipeId) => void;
  maskId: MaskRecipeId;
  setMask: (id: MaskRecipeId) => void;
  applyRemix: (kind: RemixKind) => void;
  seedHistory: SeedHistoryEntry[];
  restoreSeed: (seed: string) => void;
  selectedPreset: UsagePreset | undefined;
  exportSelectedLook: () => void;
  copySelectedLook: () => Promise<void>;
  importLookFile: (file: File | undefined) => Promise<void>;
  copyStatus: string;
};

export function QuickStartCraft({
  config,
  handlers,
  palettes,
  craftOpen,
  setCraftOpen,
  flatPreview,
  toggleFlatPreview,
  atmosphereChip,
  setAtmosphere,
  materialId,
  setMaterial,
  maskId,
  setMask,
  applyRemix,
  seedHistory,
  restoreSeed,
  selectedPreset,
  exportSelectedLook,
  copySelectedLook,
  importLookFile,
  copyStatus,
}: QuickStartCraftProps) {
  return (
    <details
      id="create-step-craft"
      open={craftOpen}
      onToggle={(event) => setCraftOpen(event.currentTarget.open)}
      {...stylex.props(workspaceStyles.craft, workspaceStyles.createStepAnchor)}
    >
      <summary {...stylex.props(workspaceStyles.craftSummary)} aria-expanded={craftOpen}>
        Craft
      </summary>
      <div {...stylex.props(workspaceStyles.craftBody)}>
        <div {...stylex.props(workspaceStyles.lookPackRow)}>
          <Button
            {...stylex.props(buttonStyles.base, flatPreview && buttonStyles.active)}
            aria-pressed={flatPreview}
            onClick={toggleFlatPreview}
            title="Temporarily strip atmosphere, material, and frame to judge the raw composition"
          >
            {flatPreview ? 'Show full look' : 'Flat preview'}
          </Button>
          {flatPreview && (
            <span {...stylex.props(workspaceStyles.flatPreviewHint)}>
              Atmosphere, material, and frame off. Export still uses the full look.
            </span>
          )}
        </div>

        <RecipeChips
          label="Composition"
          activeId={config.composition ?? EVEN_COMPOSITION.id}
          recipes={COMPOSITION_RECIPES}
          onSelect={(id) => handlers.commitConfig(withComposition(config, id))}
          fallback={EVEN_COMPOSITION.description}
        />
        <RecipeChips
          label="Atmosphere"
          activeId={atmosphereChip}
          recipes={ATMOSPHERE_RECIPES}
          onSelect={(id) => setAtmosphere(id as AtmosphereId)}
          fallback="Fine-tune gradient wash without opening Advanced."
        />
        <RecipeChips
          label="Material"
          activeId={materialId}
          recipes={MATERIAL_RECIPES}
          onSelect={(id) => setMaterial(id as MaterialRecipeId)}
          fallback="Paper, noise, or grid underlay under the patterns."
        />
        <RecipeChips
          label="Frame"
          activeId={maskId}
          recipes={MASK_RECIPES}
          onSelect={(id) => setMask(id as MaskRecipeId)}
          fallback="Vignette or soft frame to focus the composition."
        />

        <div {...stylex.props(workspaceStyles.quickRow)}>
          <FormSelect
            label="Palette"
            value={config.paletteId}
            options={palettes.map((palette) => ({ value: palette.id, label: palette.name }))}
            onChange={(value) => handlers.updateConfig('paletteId', value)}
          />
          <FormSlider
            label="Density"
            value={config.density.patternDensity}
            min={0}
            max={1}
            step={0.05}
            formatValue={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => handlers.updateDensity('patternDensity', value)}
          />
        </div>
        <div {...stylex.props(workspaceStyles.quickField)}>
          <span id="remix-label">Remix</span>
          <div role="group" aria-labelledby="remix-label" {...stylex.props(workspaceStyles.remixRow)}>
            {REMIX_OPTIONS.filter((option) => option.id !== 'motion').map((option) => (
              <Button
                key={option.id}
                {...stylex.props(buttonStyles.base, workspaceStyles.remixButton)}
                title={option.description}
                onClick={() => applyRemix(option.id)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>

        {seedHistory.length > 0 && (
          <div {...stylex.props(workspaceStyles.quickField)}>
            <span id="seed-history-label">Recent seeds</span>
            <div
              role="listbox"
              aria-labelledby="seed-history-label"
              onKeyDown={(event) => {
                const current = Math.max(
                  0,
                  seedHistory.findIndex((entry) => entry.seed === config.seed),
                );
                const index = seedIndexFromKey(event.key, current, seedHistory.length);
                if (index === null) return;
                event.preventDefault();
                const entry = seedHistory[index]!;
                restoreSeed(entry.seed);
                document.querySelector<HTMLElement>(`#seed-option-${entry.seed}`)?.focus();
              }}
              {...stylex.props(workspaceStyles.seedHistoryRow)}
            >
              {seedHistory.map((entry) => {
                const active = entry.seed === config.seed;
                return (
                  <button
                    id={`seed-option-${entry.seed}`}
                    key={`${entry.seed}-${entry.at}`}
                    type="button"
                    role="option"
                    tabIndex={active ? 0 : -1}
                    aria-selected={active}
                    title={`Restore seed ${entry.seed}`}
                    onClick={() => restoreSeed(entry.seed)}
                    {...stylex.props(workspaceStyles.seedHistoryChip, active && workspaceStyles.seedHistoryChipActive)}
                  >
                    {entry.seed.slice(0, 8)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div {...stylex.props(workspaceStyles.lookPackRow)}>
          {selectedPreset && (
            <>
              <Button
                {...stylex.props(buttonStyles.base)}
                onClick={exportSelectedLook}
                title="Download this look as a JSON pack"
              >
                Export look pack
              </Button>
              <Button
                {...stylex.props(buttonStyles.base)}
                onClick={() => void copySelectedLook()}
                title="Copy look pack JSON"
              >
                Copy look JSON
              </Button>
            </>
          )}
          <label {...stylex.props(workspaceStyles.lookImportLabel)}>
            Import look…
            <input
              type="file"
              accept="application/json,.json"
              aria-label="Import look pack JSON"
              onChange={(event) => {
                void importLookFile(event.target.files?.[0]);
                event.currentTarget.value = '';
              }}
              {...stylex.props(workspaceStyles.lookImportInput)}
            />
          </label>
        </div>
        {copyStatus && (
          <span role="status" {...stylex.props(workspaceStyles.flatPreviewHint)}>
            {copyStatus}
          </span>
        )}
      </div>
    </details>
  );
}

function RecipeChips({
  label,
  activeId,
  recipes,
  onSelect,
  fallback,
}: {
  label: string;
  activeId: string;
  recipes: readonly { id: string; name: string; description: string }[];
  onSelect: (id: string) => void;
  fallback: string;
}) {
  const description =
    activeId === 'custom'
      ? 'Look wash — pick a chip to replace it.'
      : recipes.find((item) => item.id === activeId)?.description;
  const labelId = `${label.toLowerCase()}-label`;
  return (
    <div {...stylex.props(workspaceStyles.quickField)}>
      <span id={labelId}>{label}</span>
      <div role="group" aria-labelledby={labelId} {...stylex.props(workspaceStyles.atmosphereRow)}>
        {recipes.map((recipe) => (
          <button
            key={recipe.id}
            type="button"
            title={recipe.description}
            aria-pressed={activeId === recipe.id}
            onClick={() => onSelect(recipe.id)}
            {...stylex.props(
              workspaceStyles.atmosphereChip,
              activeId === recipe.id && workspaceStyles.atmosphereChipActive,
            )}
          >
            {recipe.name}
          </button>
        ))}
      </div>
      <span {...stylex.props(workspaceStyles.usageDescription)}>{description ?? fallback}</span>
    </div>
  );
}
