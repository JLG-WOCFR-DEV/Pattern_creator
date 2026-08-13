import { useEffect, useMemo, useState } from 'react';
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
import { exportVariantsAsPng } from './batch-export.js';
import { createComparisonVariants, type ComparisonMode } from './comparison-variants.js';
import { useComparisonTimeline } from './hooks/useComparisonTimeline.js';

interface VariantComparatorProps {
  config: GeneratorConfig;
  onChoose: (config: GeneratorConfig) => void;
  onClose: () => void;
  onStatus?: (message: string) => void;
}

interface ComparisonGridProps {
  config: GeneratorConfig;
  mode: ComparisonMode;
  onChoose: VariantComparatorProps['onChoose'];
  progress: number;
}

const COMPARISON_MODES: Array<{ mode: ComparisonMode; label: string }> = [
  { mode: 'visual', label: 'Visual' },
  { mode: 'motion', label: 'Motion' },
  { mode: 'mixed', label: 'Mixed' },
];

const MODE_DESCRIPTIONS: Record<ComparisonMode, string> = {
  visual: 'Four seeds, same motion. Click a card to apply it.',
  motion: 'Same composition, four timings. Easiest way to compare motion.',
  mixed: 'Seeds and motion both vary.',
};

export function VariantComparator({ config, onChoose, onClose, onStatus }: VariantComparatorProps) {
  const [mode, setMode] = useState<ComparisonMode>('visual');
  const [exporting, setExporting] = useState(false);

  const handleExportAllPng = async () => {
    if (exporting) return;
    setExporting(true);
    onStatus?.('Exporting 4 PNG variants…');
    try {
      const items = createComparisonVariants(config, mode).map((variant) => ({
        config: variant.config,
        label: variant.label,
      }));
      const result = await exportVariantsAsPng(items);
      if (result.failed.length === 0) {
        onStatus?.(`Exported ${result.exported} PNG variants.`);
      } else if (result.exported === 0) {
        onStatus?.('PNG batch export failed. Try a single PNG from Create.');
      } else {
        onStatus?.(`Exported ${result.exported} PNG; failed: ${result.failed.join(', ')}.`);
      }
    } catch {
      onStatus?.('PNG batch export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <section {...stylex.props(workspaceStyles.compareShell)} aria-labelledby="compare-title">
      <ComparatorHeader
        exporting={exporting}
        mode={mode}
        onClose={onClose}
        onExportAllPng={() => {
          void handleExportAllPng();
        }}
      />
      <ComparisonModeControl mode={mode} onChange={setMode} />
      {mode === 'visual' && (
        <p {...stylex.props(workspaceStyles.compareHint)}>
          Switch to Motion to compare timing on the same composition.
        </p>
      )}
      {mode === 'visual' ? (
        <ComparisonGrid config={config} mode={mode} onChoose={onChoose} progress={1} />
      ) : (
        <AnimatedComparison key={mode} config={config} mode={mode} onChoose={onChoose} />
      )}
    </section>
  );
}

function ComparatorHeader({
  exporting,
  mode,
  onClose,
  onExportAllPng,
}: {
  exporting: boolean;
  mode: ComparisonMode;
  onClose: () => void;
  onExportAllPng: () => void;
}) {
  return (
    <div {...stylex.props(workspaceStyles.compareHeader)}>
      <div {...stylex.props(workspaceStyles.compareHeaderCopy)}>
        <h2 id="compare-title" {...stylex.props(workspaceStyles.compareTitle)}>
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

function AnimatedComparison(props: Omit<ComparisonGridProps, 'progress'>) {
  const timeline = useComparisonTimeline();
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

function ComparisonGrid({ config, mode, onChoose, progress }: ComparisonGridProps) {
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
      return { ...variant, scene };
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
        <button
          key={variant.label}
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
      ))}
    </div>
  );
}
