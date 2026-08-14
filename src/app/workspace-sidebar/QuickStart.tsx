import { useEffect, useRef, useState } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import { buttonStyles } from '../../styles/components.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { getAllPalettes } from '../../palettes/palette-manager.js';
import { applyLookPack, parseLookPackText } from '../look-import.js';
import { applyAtmosphere, ATMOSPHERE_RECIPES, resolveAtmosphereChip, type AtmosphereId } from '../atmosphere.js';
import { DEFAULT_ENABLED_PATTERNS } from '../app-config.js';
import { FormSelect } from '../components/FormSelect.js';
import { FormSlider } from '../components/FormSlider.js';
import { applyIconMode, type IconMode } from '../icon-mode.js';
import { applyPlacement } from '../placement.js';
import { copyLookPack, downloadLookPack } from '../look-export.js';
import { captureLookDepth, flattenLook, isLookFlat, restoreLookDepth, type LookDepthSnapshot } from '../look-flat.js';
import { applyMaterial, findMaterialKindId, MATERIAL_RECIPES, type MaterialRecipeId } from '../materials.js';
import { applyMask, findMaskKindId, MASK_RECIPES, type MaskRecipeId } from '../masks.js';
import { REMIX_OPTIONS, remixConfig, type RemixKind } from '../remix.js';
import { pushSeedHistory, type SeedHistoryEntry } from '../seed-history.js';
import { completeOnboarding, hasCompletedOnboarding } from '../starter-templates.js';
import {
  applyUsagePreset,
  findMatchingUsagePresetId,
  getUsagePreset,
  isUsagePresetId,
  USAGE_PRESETS,
  looksForCreateGrid,
  type UsagePresetId,
} from '../usage-presets.js';
import { ExportToolbar } from './ToolbarSections.js';
import { useWorkspaceConfig, useWorkspacePlayback } from './workspace-contexts.js';
import type { WorkspaceSidebarProps } from './types.js';

const COMPACT_CREATE_QUERY = '(max-width: 800px)';
const TILE_LOOK_IDS: readonly UsagePresetId[] = ['seamless-texture', 'mint-seamless'];

const CANVAS_PRESET_BY_USAGE: Record<UsagePresetId, string> = {
  'web-hero-loop': '1080p',
  'social-square': 'square',
  story: 'story',
  'seamless-texture': 'custom',
  'motion-poster': 'custom',
  'soft-dawn': '1080p',
  'neon-night': 'square',
  'sunset-story': 'story',
  'paper-grid': 'custom',
  'glass-hud': '1080p',
  'mono-studio': 'custom',
  'mint-seamless': 'custom',
};

function exportLabel(format: string): string {
  return format === 'animated-svg' ? 'Animated SVG' : format === 'webm' ? 'WebM' : format.toUpperCase();
}

function listIndexFromKey(key: string, current: number, length: number): number | null {
  if (length <= 0) return null;
  if (key === 'ArrowRight' || key === 'ArrowDown') return Math.min(length - 1, current + 1);
  if (key === 'ArrowLeft' || key === 'ArrowUp') return Math.max(0, current - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  return null;
}

export function QuickStart({
  onOpenComparator,
  onShowPreview,
  onStatusMessage,
}: Pick<WorkspaceSidebarProps, 'onOpenComparator' | 'onShowPreview' | 'onStatusMessage'>) {
  const { config, handlers, onRandomSeed, setCanvasPreset } = useWorkspaceConfig();
  const palettes = getAllPalettes();
  const { setAnimationProgress, stopPlayback } = useWorkspacePlayback();
  const selectedPresetId = findMatchingUsagePresetId(config);
  const selectedPreset = selectedPresetId ? getUsagePreset(selectedPresetId) : undefined;
  const atmosphereChip = resolveAtmosphereChip(config.visualDepth);
  const materialId = findMaterialKindId(config.backgroundMaterial);
  const maskId = findMaskKindId(config.maskOverlay);
  const [showOnboarding, setShowOnboarding] = useState(() => !hasCompletedOnboarding());
  const [seedHistory, setSeedHistory] = useState<SeedHistoryEntry[]>([]);
  const [flatPreview, setFlatPreview] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const recordNextSeed = useRef(false);
  const lookDepthBackup = useRef<LookDepthSnapshot | null>(null);
  const [craftOpen, setCraftOpen] = useState(() => !window.matchMedia(COMPACT_CREATE_QUERY).matches);
  const [looksExpanded, setLooksExpanded] = useState(false);
  const visibleLooks = looksForCreateGrid(looksExpanded, selectedPresetId);

  useEffect(() => {
    if (!recordNextSeed.current) return;
    recordNextSeed.current = false;
    setSeedHistory((history) => pushSeedHistory(history, config.seed));
  }, [config.seed]);

  const generateNew = () => {
    recordNextSeed.current = true;
    onRandomSeed();
    onShowPreview();
  };

  const restoreSeed = (seed: string) => {
    if (seed === config.seed) return;
    stopPlayback();
    setAnimationProgress(1);
    handlers.commitConfig({ ...config, seed });
    onShowPreview();
  };

  const applyRemix = (kind: RemixKind) => {
    const entropy = `${config.seed}|${kind}|${Date.now()}`;
    const next = remixConfig(config, kind, entropy);
    if (kind === 'seed' || kind === 'patterns') recordNextSeed.current = true;
    stopPlayback();
    setAnimationProgress(1);
    handlers.commitConfig(next);
    onShowPreview();
  };

  const applyPreset = (value: string) => {
    if (!isUsagePresetId(value)) return;
    const application = applyUsagePreset(config, value);
    stopPlayback();
    setAnimationProgress(1);
    setCanvasPreset(CANVAS_PRESET_BY_USAGE[value]);
    handlers.commitConfig(application.config);
  };

  const setIconMode = (iconMode: IconMode) => {
    handlers.commitConfig(applyIconMode(config, iconMode, DEFAULT_ENABLED_PATTERNS));
  };

  const setPlacement = (placement: 'instant' | 'reveal') => {
    const next = applyPlacement(config, placement);
    if (next === config) return;
    stopPlayback();
    setAnimationProgress(placement === 'instant' ? 1 : 0);
    handlers.commitConfig(next);
    if (placement === 'reveal') onShowPreview();
  };

  const setAtmosphere = (id: AtmosphereId) => {
    handlers.commitConfig(applyAtmosphere(config, id));
  };

  const setMaterial = (id: MaterialRecipeId) => {
    handlers.commitConfig(applyMaterial(config, id));
  };

  const setMask = (id: MaskRecipeId) => {
    handlers.commitConfig(applyMask(config, id));
  };

  const setSeamlessEnabled = (enabled: boolean) => {
    handlers.commitConfig({ ...config, seamless: { ...config.seamless, enabled } });
  };

  const setSeamlessPreview = (preview: boolean) => {
    handlers.commitConfig({ ...config, seamless: { ...config.seamless, preview } });
  };

  const showSeamlessChrome =
    config.seamless.enabled || (selectedPresetId !== undefined && TILE_LOOK_IDS.includes(selectedPresetId));

  const dismissOnboarding = () => {
    completeOnboarding();
    setShowOnboarding(false);
  };

  const exportSelectedLook = () => {
    if (!selectedPreset) return;
    downloadLookPack(selectedPreset);
  };

  const copySelectedLook = async () => {
    if (!selectedPreset) return;
    try {
      await copyLookPack(selectedPreset);
      setCopyStatus('Look JSON copied.');
    } catch {
      setCopyStatus('Clipboard unavailable.');
    }
  };

  const toggleFlatPreview = () => {
    if (!flatPreview) {
      lookDepthBackup.current = captureLookDepth(config);
      stopPlayback();
      setAnimationProgress(1);
      handlers.commitConfig(flattenLook(config));
      setFlatPreview(true);
      return;
    }
    if (lookDepthBackup.current) {
      stopPlayback();
      setAnimationProgress(1);
      handlers.commitConfig(restoreLookDepth(config, lookDepthBackup.current));
    }
    lookDepthBackup.current = null;
    setFlatPreview(false);
  };

  // If the user applies a look / atmosphere while flat, drop the backup.
  useEffect(() => {
    if (flatPreview && !isLookFlat(config) && lookDepthBackup.current) {
      // User changed depth while flat was on — treat current as the new full look.
      lookDepthBackup.current = captureLookDepth(config);
      setFlatPreview(false);
    }
  }, [config, flatPreview]);

  const importLookFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseLookPackText(text);
      if (!parsed.ok) {
        onStatusMessage?.(
          parsed.error.includes('could not') ? parsed.error : `Look pack could not be imported. ${parsed.error}`,
        );
        return;
      }
      const application = applyLookPack(config, parsed.pack);
      stopPlayback();
      setAnimationProgress(1);
      handlers.commitConfig(application.config);
      onShowPreview();
    } catch {
      onStatusMessage?.('The look pack could not be read.');
    }
  };

  return (
    <section {...stylex.props(workspaceStyles.quickStart)} aria-labelledby="look-presets-label">
      {showOnboarding && (
        <div {...stylex.props(workspaceStyles.onboarding)} role="region" aria-label="Getting started">
          <span {...stylex.props(workspaceStyles.onboardingTitle)}>Look → Generate → Export</span>
          <p {...stylex.props(workspaceStyles.onboardingCopy)}>
            The path at the top stays put. Pick a look, generate a seed, then export. Craft, Motion, and More are
            optional.
          </p>
          <div {...stylex.props(workspaceStyles.onboardingActions)}>
            <Button {...stylex.props(buttonStyles.base, buttonStyles.primary)} onClick={dismissOnboarding}>
              Got it
            </Button>
          </div>
        </div>
      )}

      <div {...stylex.props(workspaceStyles.createAxes)}>
        <div {...stylex.props(workspaceStyles.iconModeField)}>
          <span id="icon-mode-label">Pack</span>
          <div role="group" aria-labelledby="icon-mode-label" {...stylex.props(workspaceStyles.iconModeToggle)}>
            <Button
              {...stylex.props(
                workspaceStyles.iconModeButton,
                config.iconMode === 'simple' && workspaceStyles.iconModeButtonActive,
              )}
              aria-pressed={config.iconMode === 'simple'}
              onClick={() => setIconMode('simple')}
              title="Phosphor icons. They stay still once placed."
            >
              Still
            </Button>
            <Button
              {...stylex.props(
                workspaceStyles.iconModeButton,
                config.iconMode === 'animated' && workspaceStyles.iconModeButtonActive,
              )}
              aria-pressed={config.iconMode === 'animated'}
              onClick={() => setIconMode('animated')}
              title="ItsHover icons. They can wiggle after they are placed — not how they appear."
            >
              Live
            </Button>
          </div>
        </div>
        <div {...stylex.props(workspaceStyles.iconModeField)}>
          <span id="placement-label">Appear</span>
          <div role="group" aria-labelledby="placement-label" {...stylex.props(workspaceStyles.iconModeToggle)}>
            <Button
              {...stylex.props(
                workspaceStyles.iconModeButton,
                config.motion.placement === 'instant' && workspaceStyles.iconModeButtonActive,
              )}
              aria-pressed={config.motion.placement === 'instant'}
              onClick={() => setPlacement('instant')}
              title="The whole grid appears at once. Independent of Still / Live."
            >
              Instant
            </Button>
            <Button
              {...stylex.props(
                workspaceStyles.iconModeButton,
                config.motion.placement === 'reveal' && workspaceStyles.iconModeButtonActive,
              )}
              aria-pressed={config.motion.placement === 'reveal'}
              onClick={() => setPlacement('reveal')}
              title="Cells appear in sequence using the Motion recipe."
            >
              Stagger
            </Button>
          </div>
        </div>
      </div>

      <div id="create-step-look" {...stylex.props(workspaceStyles.quickField, workspaceStyles.createStepAnchor)}>
        <span id="look-presets-label">Look</span>
        <div
          role="listbox"
          aria-labelledby="look-presets-label"
          aria-activedescendant={selectedPresetId ? `look-option-${selectedPresetId}` : undefined}
          onKeyDown={(event) => {
            const current = Math.max(
              0,
              visibleLooks.findIndex((preset) => preset.id === selectedPresetId),
            );
            const next = listIndexFromKey(event.key, current, visibleLooks.length);
            if (next === null) return;
            event.preventDefault();
            const preset = visibleLooks[next]!;
            applyPreset(preset.id);
            document.getElementById(`look-option-${preset.id}`)?.focus();
          }}
          {...stylex.props(workspaceStyles.lookGrid)}
        >
          {visibleLooks.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                id={`look-option-${preset.id}`}
                key={preset.id}
                type="button"
                role="option"
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                title={preset.description}
                onClick={() => applyPreset(preset.id)}
                {...stylex.props(workspaceStyles.lookCard, active && workspaceStyles.lookCardActive)}
              >
                <span
                  {...stylex.props(workspaceStyles.lookSwatch)}
                  style={{ backgroundImage: preset.lookSwatch }}
                  aria-hidden="true"
                />
                <span {...stylex.props(workspaceStyles.lookCardName)}>{preset.lookLabel}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          {...stylex.props(workspaceStyles.lookMore)}
          aria-expanded={looksExpanded}
          onClick={() => setLooksExpanded((open) => !open)}
        >
          {looksExpanded ? 'Fewer looks' : `All ${USAGE_PRESETS.length} looks`}
        </button>
        <p {...stylex.props(workspaceStyles.lookDescription)}>
          {selectedPreset
            ? `${selectedPreset.description} Best export: ${exportLabel(selectedPreset.export.recommendedFormat)}.`
            : 'Pick a look for format, motion, and atmosphere — palette and seed stay yours.'}
        </p>
      </div>

      <div id="create-step-generate" {...stylex.props(workspaceStyles.quickRow, workspaceStyles.createStepAnchor)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.primary, workspaceStyles.primaryAction)}
          onClick={generateNew}
        >
          Generate
        </Button>
        <Button {...stylex.props(buttonStyles.base, workspaceStyles.primaryAction)} onClick={onOpenComparator}>
          Compare variants
        </Button>
      </div>

      {showSeamlessChrome && (
        <div {...stylex.props(workspaceStyles.quickField)}>
          <span id="seamless-label">Seamless</span>
          <div role="group" aria-labelledby="seamless-label" {...stylex.props(workspaceStyles.iconModeToggle)}>
            <Button
              {...stylex.props(
                workspaceStyles.iconModeButton,
                config.seamless.enabled && workspaceStyles.iconModeButtonActive,
              )}
              aria-pressed={config.seamless.enabled}
              onClick={() => setSeamlessEnabled(!config.seamless.enabled)}
              title="Repeat the canvas as a tile"
            >
              Seamless tile
            </Button>
            {config.seamless.enabled && (
              <Button
                {...stylex.props(
                  workspaceStyles.iconModeButton,
                  config.seamless.preview && workspaceStyles.iconModeButtonActive,
                )}
                aria-pressed={config.seamless.preview}
                onClick={() => setSeamlessPreview(!config.seamless.preview)}
                title="Show a 3×3 sheet so tile edges can be checked"
              >
                3×3 preview
              </Button>
            )}
          </div>
          <span {...stylex.props(workspaceStyles.usageDescription)}>
            {config.seamless.enabled && config.seamless.preview
              ? 'Canvas shows a 3×3 sheet so edges can be checked.'
              : config.seamless.enabled
                ? 'Single tile. Turn on 3×3 preview to inspect repeats.'
                : 'Off. Tile and Mint looks turn this on automatically.'}
          </span>
        </div>
      )}

      <ExportToolbar flush />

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

          <div {...stylex.props(workspaceStyles.quickField)}>
            <span id="atmosphere-label">Atmosphere</span>
            <div role="group" aria-labelledby="atmosphere-label" {...stylex.props(workspaceStyles.atmosphereRow)}>
              {ATMOSPHERE_RECIPES.map((recipe) => {
                const active = atmosphereChip === recipe.id;
                return (
                  <button
                    key={recipe.id}
                    type="button"
                    title={recipe.description}
                    aria-pressed={active}
                    onClick={() => setAtmosphere(recipe.id)}
                    {...stylex.props(workspaceStyles.atmosphereChip, active && workspaceStyles.atmosphereChipActive)}
                  >
                    {recipe.name}
                  </button>
                );
              })}
            </div>
            <span {...stylex.props(workspaceStyles.usageDescription)}>
              {atmosphereChip === 'custom'
                ? 'Look wash — pick a chip to replace it.'
                : (ATMOSPHERE_RECIPES.find((recipe) => recipe.id === atmosphereChip)?.description ??
                  'Fine-tune gradient wash without opening Advanced.')}
            </span>
          </div>

          <div {...stylex.props(workspaceStyles.quickField)}>
            <span id="material-label">Material</span>
            <div role="group" aria-labelledby="material-label" {...stylex.props(workspaceStyles.atmosphereRow)}>
              {MATERIAL_RECIPES.map((recipe) => {
                const active = materialId === recipe.id;
                return (
                  <button
                    key={recipe.id}
                    type="button"
                    title={recipe.description}
                    aria-pressed={active}
                    onClick={() => setMaterial(recipe.id)}
                    {...stylex.props(workspaceStyles.atmosphereChip, active && workspaceStyles.atmosphereChipActive)}
                  >
                    {recipe.name}
                  </button>
                );
              })}
            </div>
            <span {...stylex.props(workspaceStyles.usageDescription)}>
              {MATERIAL_RECIPES.find((recipe) => recipe.id === materialId)?.description ??
                'Paper, noise, or grid underlay under the patterns.'}
            </span>
          </div>

          <div {...stylex.props(workspaceStyles.quickField)}>
            <span id="frame-label">Frame</span>
            <div role="group" aria-labelledby="frame-label" {...stylex.props(workspaceStyles.atmosphereRow)}>
              {MASK_RECIPES.map((recipe) => {
                const active = maskId === recipe.id;
                return (
                  <button
                    key={recipe.id}
                    type="button"
                    title={recipe.description}
                    aria-pressed={active}
                    onClick={() => setMask(recipe.id)}
                    {...stylex.props(workspaceStyles.atmosphereChip, active && workspaceStyles.atmosphereChipActive)}
                  >
                    {recipe.name}
                  </button>
                );
              })}
            </div>
            <span {...stylex.props(workspaceStyles.usageDescription)}>
              {MASK_RECIPES.find((recipe) => recipe.id === maskId)?.description ??
                'Vignette or soft frame to focus the composition.'}
            </span>
          </div>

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
              {REMIX_OPTIONS.map((option) => (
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
                aria-activedescendant={
                  seedHistory.some((entry) => entry.seed === config.seed) ? `seed-option-${config.seed}` : undefined
                }
                onKeyDown={(event) => {
                  const current = Math.max(
                    0,
                    seedHistory.findIndex((entry) => entry.seed === config.seed),
                  );
                  const next = listIndexFromKey(event.key, current, seedHistory.length);
                  if (next === null) return;
                  event.preventDefault();
                  const entry = seedHistory[next]!;
                  restoreSeed(entry.seed);
                  document.getElementById(`seed-option-${entry.seed}`)?.focus();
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
                      {...stylex.props(
                        workspaceStyles.seedHistoryChip,
                        active && workspaceStyles.seedHistoryChipActive,
                      )}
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
                  title="Download this look as a JSON pack (patch + export contract)"
                >
                  Export look pack
                </Button>
                <Button
                  {...stylex.props(buttonStyles.base)}
                  onClick={() => {
                    void copySelectedLook();
                  }}
                  title="Copy look pack JSON to the clipboard"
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
    </section>
  );
}
