import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import type { GeneratorConfig, SceneSpec } from '../generator/types.js';
import { generateScene } from '../generator/generateScene.js';
import { ensureIconPacksForConfig, iconPacksReadyForConfig } from './icon-pack-runtime.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { buttonStyles, formControlStyles } from '../styles/components.stylex';
import { workspaceStyles } from '../styles/workspace.stylex';
import { appendClassName } from './append-class-name.js';
import { PlaybackSlider } from './components/PlaybackSlider.js';
import { useComparisonExport } from './ComparisonExportContext.js';
import { canCompareCompositions, createComparisonVariants, type ComparisonMode } from './comparison-variants.js';
import { useComparisonTimeline } from './hooks/useComparisonTimeline.js';
import type { ResolvedPerformanceMode } from './performance-mode.js';
import { DEFAULT_CONFIG } from './app-config.js';
import { useCollectionRefresh } from './hooks/useCollectionRefresh.js';
import { generateVariation } from '../generator/variation.js';
import {
  AUTO_VARIANT_LIMIT,
  deleteSavedVariant,
  deleteSavedVariants,
  isDisposableVariant,
  loadVariantHistory,
  rememberVariants,
  restoreSavedVariants,
  updateSavedVariant,
  variantKey,
  type SavedVariant,
} from '../templates/comparison-history.js';
import { VariantHistory } from './VariantHistory.js';
import { studioStyles } from '../styles/studio.stylex';

interface VariantComparatorProps {
  config: GeneratorConfig;
  onChoose: (config: GeneratorConfig) => void;
  onClose: () => void;
  onStatus?: (message: string) => void;
  performanceMode?: ResolvedPerformanceMode;
}

interface ComparisonGridProps {
  onFavorite: (config: GeneratorConfig, label: string) => void;
  favoriteIds: ReadonlySet<string>;
  config: GeneratorConfig;
  mode: ComparisonMode;
  onChoose: VariantComparatorProps['onChoose'];
  progress: number;
}

const COMPARISON_MODES: Array<{ mode: ComparisonMode; label: string }> = [
  { mode: 'visual', label: 'Visual' },
  { mode: 'composition', label: 'Composition' },
  { mode: 'motion', label: 'Motion' },
  { mode: 'mixed', label: 'Mixed' },
];

const MODE_DESCRIPTIONS: Record<ComparisonMode, string> = {
  visual: 'Four seeds, same motion. Click a card to apply it.',
  composition: 'Four ways to arrange the motifs, same look. Click a card to apply it.',
  motion: 'Same composition, four timings. Easiest way to compare motion.',
  mixed: 'Seeds and motion both vary.',
};

export function VariantComparator({
  config,
  onChoose,
  onClose,
  onStatus,
  performanceMode = 'full',
}: VariantComparatorProps) {
  const [mode, setMode] = useState<ComparisonMode>('visual');
  const { exporting, feedback, start, cancel, setItems } = useComparisonExport();
  const [round, setRound] = useState(0);
  const [records, setRecords] = useState(() => loadVariantHistory(DEFAULT_CONFIG));
  useCollectionRefresh('variants', () => setRecords(loadVariantHistory(DEFAULT_CONFIG)));
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [cleared, setCleared] = useState<{ previous: SavedVariant[]; count: number } | null>(null);
  const remember = useEffectEvent((items: { config: GeneratorConfig; label: string }[]) =>
    rememberVariants(items, DEFAULT_CONFIG, selected),
  );
  const comparisonBase = useMemo(
    () => (round ? generateVariation(config, `${config.seed}-set${round}`) : config),
    [config, round],
  );
  const favoriteIds = useMemo(
    () => new Set(records.flatMap((record) => (record.favorite ? [record.id] : []))),
    [records],
  );
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let cancelled = false;
    void ensureIconPacksForConfig(comparisonBase).then(() => {
      if (cancelled) return;
      const next = remember(createComparisonVariants(comparisonBase, mode));
      if (next) setRecords(next);
      else onStatus?.('Variant history could not be saved. Download your favorites to keep them.');
    });
    return () => {
      cancelled = true;
    };
  }, [comparisonBase, mode, onStatus]);

  const updateRecord = (id: string, patch: Partial<Pick<SavedVariant, 'name' | 'favorite'>>) => {
    const next = updateSavedVariant(id, patch, DEFAULT_CONFIG);
    if (next) setRecords(next);
    else onStatus?.('Variant history could not be saved.');
  };
  const favorite = (variant: GeneratorConfig, label: string) => {
    const id = variantKey(variant);
    if (
      !records.some((record) => record.id === id) &&
      !rememberVariants([{ config: variant, label }], DEFAULT_CONFIG, selected)
    ) {
      onStatus?.('Variant could not be saved.');
      return;
    }
    updateRecord(id, { favorite: !favoriteIds.has(id) });
  };

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const exportItems = useMemo(
    () =>
      createComparisonVariants(comparisonBase, mode).map((variant) => ({
        config: variant.config,
        label: variant.label,
      })),
    [comparisonBase, mode],
  );
  useEffect(() => {
    setItems(exportItems);
    return () => setItems(null);
  }, [exportItems, setItems]);
  useEffect(() => () => cancel(), [cancel]);

  const handleExportAllPng = (selection?: SavedVariant[]) =>
    start(
      selection ? selection.map((record) => ({ config: record.config, label: record.name })) : exportItems,
      onStatus,
    );

  return (
    <section {...stylex.props(workspaceStyles.compareShell)} aria-labelledby="compare-title">
      <ComparatorHeader
        exporting={exporting}
        onCancel={cancel}
        mode={mode}
        onClose={onClose}
        onExportAllPng={() => {
          void handleExportAllPng();
        }}
        titleRef={titleRef}
      />
      {feedback && (
        <p role={feedback.failed ? 'alert' : 'status'} {...stylex.props(studioStyles.hint)}>
          {feedback.message}
        </p>
      )}
      <ComparisonModeControl mode={mode} onChange={setMode} />
      {mode === 'composition' && !canCompareCompositions(config) && (
        <p role="status" {...stylex.props(workspaceStyles.compareHint)}>
          Placement is locked, so these keep the current arrangement. Uncheck Placement in Keep when generating to
          compare compositions.
        </p>
      )}
      <div {...stylex.props(studioStyles.group)}>
        <Button {...stylex.props(buttonStyles.base)} onClick={() => setRound((value) => value + 1)}>
          New set
        </Button>
        <span {...stylex.props(studioStyles.hint)}>
          The last {AUTO_VARIANT_LIMIT} variants stay in your history. Star or rename the ones you want to keep.
        </span>
      </div>
      {mode === 'visual' && (
        <p {...stylex.props(workspaceStyles.compareHint)}>
          Switch to Composition for four different arrangements, or to Motion to compare timing.
        </p>
      )}
      {mode === 'visual' || mode === 'composition' ? (
        <ComparisonGrid
          config={comparisonBase}
          mode={mode}
          onChoose={onChoose}
          progress={1}
          onFavorite={favorite}
          favoriteIds={favoriteIds}
        />
      ) : (
        <AnimatedComparison
          key={mode}
          config={comparisonBase}
          mode={mode}
          onChoose={onChoose}
          onFavorite={favorite}
          favoriteIds={favoriteIds}
          performanceMode={performanceMode}
        />
      )}
      <VariantHistory
        records={records}
        selected={selected}
        exporting={exporting}
        onChoose={onChoose}
        onUpdate={updateRecord}
        onSelect={(id) =>
          setSelected((previous) => {
            const next = new Set(previous);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          })
        }
        onDelete={(id) => {
          const next = deleteSavedVariant(id, DEFAULT_CONFIG);
          if (!next) {
            onStatus?.('Variant could not be removed.');
            return;
          }
          setRecords(next);
          setSelected((previous) => new Set([...previous].filter((value) => value !== id)));
        }}
        disposable={records.filter((record) => isDisposableVariant(record) && !selected.has(record.id)).length}
        cleared={cleared?.count ?? 0}
        onClear={() => {
          const ids = records.flatMap((record) =>
            isDisposableVariant(record) && !selected.has(record.id) ? [record.id] : [],
          );
          const result = deleteSavedVariants(new Set(ids), DEFAULT_CONFIG);
          if (!result) {
            onStatus?.('Variants could not be removed.');
            return;
          }
          setRecords(result.history);
          setCleared({ previous: result.previous, count: ids.length });
        }}
        onUndoClear={() => {
          const next = cleared && restoreSavedVariants(cleared.previous, DEFAULT_CONFIG);
          if (!next) {
            onStatus?.('Variants could not be restored.');
            return;
          }
          setRecords(next);
          setCleared(null);
        }}
        onExport={() => {
          void handleExportAllPng(records.filter((record) => selected.has(record.id)));
        }}
      />
    </section>
  );
}

function ComparatorHeader({
  exporting,
  onCancel,
  mode,
  onClose,
  onExportAllPng,
  titleRef,
}: {
  exporting: boolean;
  onCancel: () => void;
  mode: ComparisonMode;
  onClose: () => void;
  onExportAllPng: () => void;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <div {...stylex.props(workspaceStyles.compareHeader)}>
      <div {...stylex.props(workspaceStyles.compareHeaderCopy)}>
        <h2 ref={titleRef} tabIndex={-1} id="compare-title" {...stylex.props(workspaceStyles.compareTitle)}>
          Variation Lab
        </h2>
        <p {...stylex.props(workspaceStyles.compareDescription)}>{MODE_DESCRIPTIONS[mode]}</p>
      </div>
      <div {...stylex.props(workspaceStyles.compareHeaderActions)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.primary)}
          onClick={onExportAllPng}
          disabled={exporting}
          title="Download PNG for each of the four variants"
        >
          {exporting ? 'Exporting…' : 'Export 4 PNG'}
        </Button>
        {exporting && (
          <Button {...stylex.props(buttonStyles.base)} onClick={onCancel}>
            Cancel PNG batch
          </Button>
        )}
        <Button {...stylex.props(buttonStyles.base)} onClick={onClose}>
          Back to canvas
        </Button>
      </div>
    </div>
  );
}

function ComparisonModeControl({ mode, onChange }: { mode: ComparisonMode; onChange: (mode: ComparisonMode) => void }) {
  return (
    <div role="group" aria-label="Comparison mode" {...stylex.props(workspaceStyles.compareModes)}>
      {COMPARISON_MODES.map((option) => (
        <button
          key={option.mode}
          type="button"
          aria-pressed={mode === option.mode}
          onClick={() => onChange(option.mode)}
          {...stylex.props(
            workspaceStyles.compareModeButton,
            mode === option.mode && workspaceStyles.compareModeButtonActive,
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function AnimatedComparison({
  performanceMode,
  ...props
}: Omit<ComparisonGridProps, 'progress'> & { performanceMode: ResolvedPerformanceMode }) {
  const timeline = useComparisonTimeline(performanceMode);
  const progressPercent = Math.round(timeline.progress * 100);
  return (
    <>
      <div role="toolbar" aria-label="Comparison playback" {...stylex.props(workspaceStyles.compareTransport)}>
        <Button
          {...stylex.props(buttonStyles.base, buttonStyles.ghost, timeline.playing && buttonStyles.active)}
          aria-pressed={timeline.playing}
          onClick={timeline.togglePlaying}
          disabled={timeline.reducedMotion}
        >
          {timeline.playing ? 'Pause' : 'Play'}
        </Button>
        <Button {...stylex.props(buttonStyles.base, buttonStyles.ghost)} onClick={timeline.replay}>
          Replay
        </Button>
        <div {...stylex.props(workspaceStyles.compareScrubber, formControlStyles.sliderRootRow)}>
          <PlaybackSlider
            value={timeline.progress}
            onChange={timeline.scrub}
            onGrab={timeline.pause}
            ariaLabel="Comparison progress"
            controlClassName="compare-scrubber"
          />
        </div>
        <span {...stylex.props(workspaceStyles.compareProgress)}>{progressPercent}%</span>
      </div>
      <ComparisonGrid {...props} progress={timeline.progress} />
    </>
  );
}

function ComparisonGrid({ config, mode, onChoose, progress, onFavorite, favoriteIds }: ComparisonGridProps) {
  const [packReady, setPackReady] = useState(() => iconPacksReadyForConfig(config));
  useEffect(() => {
    let cancelled = false;
    void ensureIconPacksForConfig(config).then(() => {
      if (!cancelled) setPackReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [config]);

  const variants = useMemo(() => {
    if (!packReady) return [];
    const scenes = new Map<string, SceneSpec>();
    return createComparisonVariants(config, mode).map((variant) => {
      const scene = scenes.get(variant.config.seed) ?? generateScene(variant.config);
      scenes.set(variant.config.seed, scene);
      return { ...variant, scene, key: variantKey(variant.config) };
    });
  }, [config, mode, packReady]);
  const renderedVariants = useMemo(
    () =>
      variants.map((variant) => ({
        ...variant,
        svg: renderSceneToSvg(
          variant.scene,
          createAnimationState(variant.config, progress, {
            // Never run decorative CSS while four canvases rewrite every frame.
            iconCssMotionEnabled: false,
            revealProgress: progress,
            loopProgress: progress,
          }),
          // Isolate clipPath/filter ids — four SVGs share one HTML document.
          { idPrefix: `cmp-${variant.label.replaceAll(/[^a-zA-Z0-9_-]/gu, '')}-` },
        ),
      })),
    [progress, variants],
  );

  return (
    <div {...stylex.props(workspaceStyles.compareGrid)}>
      {renderedVariants.map((variant) => (
        <div key={variant.label} {...stylex.props(studioStyles.variantCard)}>
          <button
            type="button"
            {...stylex.props(workspaceStyles.compareCard)}
            onClick={() => onChoose(variant.config)}
            aria-label={`Choose variant ${variant.label}: ${variant.summary}`}
          >
            <span
              {...appendClassName(stylex.props(workspaceStyles.compareSvg), 'compare-svg')}
              dangerouslySetInnerHTML={{ __html: variant.svg }}
            />
            <span {...stylex.props(workspaceStyles.compareCaption)}>{variant.summary}</span>
          </button>
          <Button
            {...stylex.props(buttonStyles.base)}
            aria-pressed={favoriteIds.has(variant.key)}
            onClick={() => onFavorite(variant.config, variant.label)}
          >
            {favoriteIds.has(variant.key) ? '★ Favorited' : '☆ Favorite'} {variant.label}
          </Button>
        </div>
      ))}
    </div>
  );
}
