import { useMemo, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@base-ui/react/button';
import { ALL_ASSETS } from '../assets/index.js';
import type { VectorAssetDefinition, AssetWeight, RevealDirection } from '../assets/types.js';
import { getPalette } from '../palettes/palette-manager.js';
import { primitiveToSvg } from '../renderers/svg/SvgRenderer.js';
import { assetStyles, buttonStyles, inputStyles, panelStyles } from '../styles/components.stylex';
import { FormSelect } from './components/FormSelect.js';
import { FormSlider } from './components/FormSlider.js';

const WEIGHT_OPTIONS = [
  { value: 'line', label: 'Line' },
  { value: 'bold', label: 'Bold' },
  { value: 'solid', label: 'Solid' },
  { value: 'duotone', label: 'Duotone' },
] as const;

const REVEAL_DIRECTION_OPTIONS = [
  { value: 'left-to-right', label: 'Left → Right' },
  { value: 'right-to-left', label: 'Right → Left' },
  { value: 'top-to-bottom', label: 'Top → Bottom' },
  { value: 'bottom-to-top', label: 'Bottom → Top' },
  { value: 'center-horizontal', label: 'Center Horizontal' },
  { value: 'center-vertical', label: 'Center Vertical' },
] as const;

interface AssetGeneratorProps {
  paletteId: string;
}

function downloadSvg(svg: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function appendClassName(props: ReturnType<typeof stylex.props>, className: string): ReturnType<typeof stylex.props> {
  return { ...props, className: `${props.className ?? ''} ${className}`.trim() };
}

export function AssetGenerator({ paletteId }: AssetGeneratorProps) {
  const [selectedWeight, setSelectedWeight] = useState<AssetWeight>('line');
  const [revealDirection, setRevealDirection] = useState<RevealDirection>('left-to-right');
  const [revealProgress, setRevealProgress] = useState(1);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(ALL_ASSETS[0]?.id ?? '');
  const [status, setStatus] = useState('');
  const palette = getPalette(paletteId);

  const visibleAssets = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return ALL_ASSETS;
    return ALL_ASSETS.filter((asset) =>
      [asset.label, asset.id, asset.kind, asset.category, ...asset.tags].some((value) =>
        value.toLowerCase().includes(needle),
      ),
    );
  }, [query]);

  const renderAssetPreview = (asset: VectorAssetDefinition) => {
    const weight = asset.supportsWeights.includes(selectedWeight) ? selectedWeight : asset.supportsWeights[0]!;
    const primitives = asset.render({
      weight,
      foreground: palette.colors.foreground,
      background: palette.colors.panelBg,
      accent: palette.colors.accentA,
      muted: palette.colors.mutedText,
      seed: 'preview',
      variant: 0.5,
    });
    const clipId = `asset-clip-${asset.id}`;
    const revealRect = getRevealRect(revealDirection, revealProgress, 256, 256);

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<defs><clipPath id="${clipId}"><rect x="${revealRect.x}" y="${revealRect.y}" width="${revealRect.width}" height="${revealRect.height}" /></clipPath></defs>
<g clip-path="url(#${clipId})">
<rect x="0" y="0" width="256" height="256" fill="${palette.colors.panelBg}" />
${primitives.map(primitiveToSvg).join('\n')}
</g>
</svg>`;
  };

  const selectedAsset = visibleAssets.find((asset) => asset.id === selectedId) ?? visibleAssets[0];
  const previewProps = appendClassName(stylex.props(assetStyles.preview), 'asset-preview');

  const handleCopy = async () => {
    if (!selectedAsset) return;
    try {
      await navigator.clipboard.writeText(renderAssetPreview(selectedAsset));
      setStatus(`${selectedAsset.label} copied as SVG.`);
    } catch {
      setStatus('Clipboard unavailable. Use Download SVG instead.');
    }
  };

  return (
    <div {...stylex.props(assetStyles.generator)}>
      <div {...stylex.props(assetStyles.controls)}>
        <div {...stylex.props(assetStyles.assetHeader)}>
          <div>
            <h2 {...stylex.props(assetStyles.assetTitle)}>Asset Generator</h2>
            <p {...stylex.props(assetStyles.assetSubtitle)}>
              Choose, reveal and export one production-ready SVG asset.
            </p>
          </div>
          <div {...stylex.props(assetStyles.assetActions)}>
            <Button {...stylex.props(buttonStyles.base)} onClick={handleCopy} disabled={!selectedAsset}>
              Copy SVG
            </Button>
            <Button
              {...stylex.props(buttonStyles.base, buttonStyles.primary)}
              onClick={() => selectedAsset && downloadSvg(renderAssetPreview(selectedAsset), `${selectedAsset.id}.svg`)}
              disabled={!selectedAsset}
            >
              Download SVG
            </Button>
          </div>
        </div>

        <div {...stylex.props(assetStyles.filterGrid)}>
          <label {...stylex.props(assetStyles.field)}>
            Search
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name, tag, category…"
              {...stylex.props(inputStyles.textInput)}
            />
          </label>
          <FormSelect
            label="Weight"
            value={selectedWeight}
            options={WEIGHT_OPTIONS}
            onChange={(value) => setSelectedWeight(value as AssetWeight)}
          />
          <FormSelect
            label="Reveal direction"
            value={revealDirection}
            options={REVEAL_DIRECTION_OPTIONS}
            onChange={(value) => setRevealDirection(value as RevealDirection)}
          />
          <FormSlider
            label="Reveal"
            value={revealProgress}
            min={0}
            max={1}
            step={0.01}
            formatValue={(value) => `${Math.round(value * 100)}%`}
            onChange={setRevealProgress}
          />
        </div>
        <div role="status" aria-live="polite" {...stylex.props(assetStyles.status)}>
          {status || `${visibleAssets.length} assets · ${selectedAsset?.label ?? 'No selection'}`}
        </div>
      </div>

      {visibleAssets.length > 0 ? (
        <div {...stylex.props(assetStyles.grid)}>
          {visibleAssets.map((asset) => (
            <button
              key={asset.id}
              type="button"
              aria-pressed={asset.id === selectedAsset?.id}
              {...stylex.props(assetStyles.card, asset.id === selectedAsset?.id && assetStyles.cardSelected)}
              onClick={() => setSelectedId(asset.id)}
            >
              <span {...previewProps} dangerouslySetInnerHTML={{ __html: renderAssetPreview(asset) }} />
              <span {...stylex.props(assetStyles.info)}>
                <span {...stylex.props(assetStyles.name)}>{asset.label}</span>
                <span {...stylex.props(assetStyles.meta)}>
                  <span {...stylex.props(assetStyles.kind)}>{asset.kind}</span>
                  <span {...stylex.props(assetStyles.category)}>{asset.category}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div {...stylex.props(assetStyles.emptyState)} role="status">
          <p {...stylex.props(panelStyles.controlLabel)}>No asset matches “{query}”.</p>
          <p {...stylex.props(assetStyles.emptyHint)}>Try another name, tag, or category — or clear the search.</p>
          <Button {...stylex.props(buttonStyles.base)} onClick={() => setQuery('')}>
            Clear search
          </Button>
        </div>
      )}
    </div>
  );
}

function getRevealRect(
  direction: RevealDirection,
  progress: number,
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } {
  switch (direction) {
    case 'left-to-right':
      return { x: 0, y: 0, width: width * progress, height };
    case 'right-to-left':
      return { x: width * (1 - progress), y: 0, width: width * progress, height };
    case 'top-to-bottom':
      return { x: 0, y: 0, width, height: height * progress };
    case 'bottom-to-top':
      return { x: 0, y: height * (1 - progress), width, height: height * progress };
    case 'center-horizontal':
      return { x: (width * (1 - progress)) / 2, y: 0, width: width * progress, height };
    case 'center-vertical':
      return { x: 0, y: (height * (1 - progress)) / 2, width, height: height * progress };
  }
}
