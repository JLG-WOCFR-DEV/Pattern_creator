import { useEffect, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { getAllPalettes } from '../../palettes/palette-manager.js';
import { workspaceStyles } from '../../styles/workspace.stylex';
import { applyAtmosphere, resolveAtmosphereChip, type AtmosphereId } from '../atmosphere.js';
import { DEFAULT_ENABLED_PATTERNS } from '../app-config.js';
import { applyIconMode, type IconMode } from '../icon-mode.js';
import { copyLookPack, downloadLookPack } from '../look-export.js';
import { applyLookPack, parseLookPackText } from '../look-import.js';
import { generateSceneWithPacks } from '../icon-pack-runtime.js';
import { renderSettledExportSvg } from '../../renderers/svg/settled-export.js';
import { applyMask, findMaskKindId, type MaskRecipeId } from '../masks.js';
import { applyMaterial, findMaterialKindId, type MaterialRecipeId } from '../materials.js';
import { applyPlacement } from '../placement.js';
import { loadKeepLookPalette, lookApplicationLocks, saveKeepLookPalette } from '../look-palette-preference.js';
import { remixConfig, type RemixKind } from '../remix.js';
import { pushSeedHistory, type SeedHistoryEntry } from '../seed-history.js';
import { completeOnboarding, hasCompletedOnboarding } from '../starter-templates.js';
import {
  applyUsagePreset,
  findMatchingUsagePresetId,
  getUsagePreset,
  isUsagePresetId,
  looksForCreateGrid,
  type UsagePresetId,
} from '../usage-presets.js';
import { QuickStartCraft } from './QuickStartCraft.js';
import { QuickStartPrimary } from './QuickStartPrimary.js';
import type { WorkspaceSidebarProps } from './types.js';
import { useWorkspaceConfig, useWorkspacePlaybackCommands } from './workspace-contexts.js';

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

export function QuickStart({
  onOpenComparator,
  onShowPreview,
  onStatusMessage,
}: Pick<WorkspaceSidebarProps, 'onOpenComparator' | 'onShowPreview' | 'onStatusMessage'>) {
  const { config, handlers, setCanvasPreset, flatPreview, setFlatPreview } = useWorkspaceConfig();
  const palettes = getAllPalettes();
  const { setAnimationProgress, stopPlayback } = useWorkspacePlaybackCommands();
  const selectedPresetId = findMatchingUsagePresetId(config);
  const selectedPreset = selectedPresetId ? getUsagePreset(selectedPresetId) : undefined;
  const atmosphereChip = resolveAtmosphereChip(config.visualDepth);
  const materialId = findMaterialKindId(config.backgroundMaterial);
  const maskId = findMaskKindId(config.maskOverlay);
  const [showOnboarding, setShowOnboarding] = useState(() => !hasCompletedOnboarding());
  const [seedHistory, setSeedHistory] = useState<SeedHistoryEntry[]>([]);
  const [copyStatus, setCopyStatus] = useState('');
  const [craftOpen, setCraftOpen] = useState(() => !window.matchMedia(COMPACT_CREATE_QUERY).matches);
  const [looksExpanded, setLooksExpanded] = useState(false);
  const [keepPalette, setKeepPaletteState] = useState(loadKeepLookPalette);
  const setKeepPalette = (keep: boolean) => {
    saveKeepLookPalette(keep);
    setKeepPaletteState(keep);
  };
  const visibleLooks = looksForCreateGrid(looksExpanded, selectedPresetId);
  const focusPresetId = visibleLooks.some((preset) => preset.id === selectedPresetId)
    ? selectedPresetId
    : visibleLooks[0]?.id;

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- Retain previously visited seeds when the parent config changes.
    setSeedHistory((history) => pushSeedHistory(history, config.seed));
  }, [config.seed]);

  const restoreSeed = (seed: string) => {
    if (seed === config.seed) return;
    stopPlayback();
    setAnimationProgress(1);
    handlers.commitConfig({ ...config, seed });
    onShowPreview();
  };

  const applyRemix = (kind: RemixKind) => {
    const next = remixConfig(config, kind, `${config.seed}|${kind}|${Date.now()}`);
    stopPlayback();
    setAnimationProgress(1);
    handlers.commitConfig(next);
    onShowPreview();
  };

  const applyPreset = (value: string) => {
    if (!isUsagePresetId(value)) return;
    // One commit: layout, atmosphere and suggested palette share a single undo step.
    const application = applyUsagePreset(config, value, { lockedFields: lookApplicationLocks(keepPalette) });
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

  const setAtmosphere = (id: AtmosphereId) => handlers.commitConfig(applyAtmosphere(config, id));
  const setMaterial = (id: MaterialRecipeId) => handlers.commitConfig(applyMaterial(config, id));
  const setMask = (id: MaskRecipeId) => handlers.commitConfig(applyMask(config, id));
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
    if (selectedPreset) downloadLookPack(selectedPreset);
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
    stopPlayback();
    setAnimationProgress(1);
    setFlatPreview((flat) => !flat);
  };

  const importLookFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = parseLookPackText(await file.text());
      if (!parsed.ok) {
        onStatusMessage?.(
          parsed.error.includes('could not') ? parsed.error : `Look pack could not be imported. ${parsed.error}`,
        );
        return;
      }
      const candidate = applyLookPack(config, parsed.pack).config;
      renderSettledExportSvg(await generateSceneWithPacks(candidate), candidate);
      stopPlayback();
      setAnimationProgress(1);
      handlers.commitConfig(candidate);
      onShowPreview();
    } catch {
      onStatusMessage?.('The look pack could not be read.');
    }
  };

  return (
    <section {...stylex.props(workspaceStyles.quickStart)} aria-labelledby="look-presets-label">
      <QuickStartPrimary
        {...{
          config,
          showOnboarding,
          dismissOnboarding,
          setIconMode,
          setPlacement,
          visibleLooks,
          focusPresetId,
          selectedPreset,
          applyPreset,
          looksExpanded,
          setLooksExpanded,
          keepPalette,
          setKeepPalette,
          onOpenComparator,
          showSeamlessChrome,
          setSeamlessEnabled,
          setSeamlessPreview,
        }}
      />
      <QuickStartCraft
        {...{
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
        }}
      />
    </section>
  );
}
