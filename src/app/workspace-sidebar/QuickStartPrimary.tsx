import type { Dispatch, SetStateAction } from 'react';
import { Button } from '@base-ui/react/button';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig } from '../../generator/types.js';
import { buttonStyles } from '../../styles/components.stylex';
import { studioStyles } from '../../styles/studio.stylex';
import { workspaceStyles } from '../../styles/workspace.stylex';
import type { IconMode } from '../icon-mode.js';
import { USAGE_PRESETS, type UsagePreset, type UsagePresetId } from '../usage-presets.js';
import { ExportToolbar } from './ToolbarSections.js';
import { LookThumbnail } from '../LookThumbnail.js';
import { GenerationLocks } from '../GenerationLocks.js';

function listIndexFromKey(key: string, current: number, length: number): number | null {
  if (length <= 0) return null;
  if (key === 'ArrowRight' || key === 'ArrowDown') return Math.min(length - 1, current + 1);
  if (key === 'ArrowLeft' || key === 'ArrowUp') return Math.max(0, current - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  return null;
}

function exportLabel(format: string): string {
  return format === 'animated-svg' ? 'Animated SVG' : format === 'webm' ? 'WebM' : format.toUpperCase();
}

type QuickStartPrimaryProps = {
  config: GeneratorConfig;
  showOnboarding: boolean;
  dismissOnboarding: () => void;
  setIconMode: (mode: IconMode) => void;
  setPlacement: (placement: 'instant' | 'reveal') => void;
  visibleLooks: readonly UsagePreset[];
  focusPresetId: UsagePresetId | undefined;
  selectedPreset: UsagePreset | undefined;
  applyPreset: (id: string) => void;
  looksExpanded: boolean;
  setLooksExpanded: Dispatch<SetStateAction<boolean>>;
  keepPalette: boolean;
  setKeepPalette: (keep: boolean) => void;
  onOpenComparator: () => void;
  showSeamlessChrome: boolean;
  setSeamlessEnabled: (enabled: boolean) => void;
  setSeamlessPreview: (preview: boolean) => void;
};

export function QuickStartPrimary({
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
}: QuickStartPrimaryProps) {
  return (
    <>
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
            {(['simple', 'animated'] as const).map((mode) => (
              <Button
                key={mode}
                {...stylex.props(
                  workspaceStyles.iconModeButton,
                  config.iconMode === mode && workspaceStyles.iconModeButtonActive,
                )}
                aria-pressed={config.iconMode === mode}
                onClick={() => setIconMode(mode)}
                title={
                  mode === 'simple'
                    ? 'Phosphor icons. They stay still once placed.'
                    : 'ItsHover icons. They can wiggle after they are placed — not how they appear.'
                }
              >
                {mode === 'simple' ? 'Still' : 'Live'}
              </Button>
            ))}
          </div>
        </div>
        <div {...stylex.props(workspaceStyles.iconModeField)}>
          <span id="placement-label">Appear</span>
          <div role="group" aria-labelledby="placement-label" {...stylex.props(workspaceStyles.iconModeToggle)}>
            {(['instant', 'reveal'] as const).map((placement) => (
              <Button
                key={placement}
                {...stylex.props(
                  workspaceStyles.iconModeButton,
                  config.motion.placement === placement && workspaceStyles.iconModeButtonActive,
                )}
                aria-pressed={config.motion.placement === placement}
                onClick={() => setPlacement(placement)}
                title={
                  placement === 'instant'
                    ? 'The whole grid appears at once. Independent of Still / Live.'
                    : 'Cells appear in sequence using the Motion recipe.'
                }
              >
                {placement === 'instant' ? 'Instant' : 'Stagger'}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div id="create-step-look" {...stylex.props(workspaceStyles.quickField, workspaceStyles.createStepAnchor)}>
        <span id="look-presets-label">Look</span>
        <div
          role="listbox"
          aria-labelledby="look-presets-label"
          onKeyDown={(event) => {
            const current = Math.max(
              0,
              visibleLooks.findIndex((preset) => preset.id === focusPresetId),
            );
            const next = listIndexFromKey(event.key, current, visibleLooks.length);
            if (next === null) return;
            event.preventDefault();
            const preset = visibleLooks[next]!;
            applyPreset(preset.id);
            document.querySelector<HTMLElement>(`#look-option-${preset.id}`)?.focus();
          }}
          {...stylex.props(workspaceStyles.lookGrid)}
        >
          {visibleLooks.map((preset) => {
            const active = selectedPreset?.id === preset.id;
            return (
              <button
                id={`look-option-${preset.id}`}
                key={preset.id}
                type="button"
                role="option"
                tabIndex={preset.id === focusPresetId ? 0 : -1}
                aria-selected={active}
                title={preset.description}
                onClick={() => applyPreset(preset.id)}
                {...stylex.props(workspaceStyles.lookCard, active && workspaceStyles.lookCardActive)}
              >
                <LookThumbnail config={config} preset={preset} keepPalette={keepPalette} />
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
        <label {...stylex.props(studioStyles.check, workspaceStyles.lookKeepPalette)}>
          <input
            id="look-keep-palette"
            type="checkbox"
            checked={keepPalette}
            onChange={(event) => setKeepPalette(event.target.checked)}
          />
          Keep current palette
        </label>
        <p {...stylex.props(workspaceStyles.lookDescription)}>
          {selectedPreset
            ? `${selectedPreset.description} Best export: ${exportLabel(selectedPreset.export.recommendedFormat)}.`
            : keepPalette
              ? 'Pick a look for format, motion, and atmosphere — palette and seed stay yours.'
              : 'Pick a look for format, motion, atmosphere, and palette — your seed stays yours.'}
        </p>
      </div>

      <div id="create-step-generate" {...stylex.props(workspaceStyles.quickRow, workspaceStyles.createStepAnchor)}>
        <Button
          id="compare-variants-trigger"
          {...stylex.props(buttonStyles.base, workspaceStyles.primaryAction)}
          onClick={onOpenComparator}
        >
          Compare variants
        </Button>
      </div>
      <GenerationLocks />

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
    </>
  );
}
