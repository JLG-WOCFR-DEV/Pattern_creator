import { useCallback } from 'react';
import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';
import { getPaletteById } from '../../palettes/palette-manager.js';
import { getCanvasSize } from '../../generator/grid.js';
import { createSeamlessCssSnippet } from '../../renderers/svg/seamless.js';
import {
  isAnimatedExportRelevant,
  renderAnimatedSvg,
  renderAnimationFrames,
} from '../../renderers/animation/animated-svg.js';
import { createAnimationState } from '../../renderers/animation/animation-state.js';
import { canExportWebM, recordAnimationWebM } from '../../renderers/animation/webm.js';
import { renderSceneToSvg } from '../../renderers/svg/SvgRenderer.js';
import { isRasterBlob, type RasterMimeType } from '../../export/raster.js';
import { encodeConfigToUrl } from '../../templates/url-share.js';
import { staticExportProgress } from '../playback-policy.js';
import type { ConfigState } from './useConfigState.js';

type Notify = React.Dispatch<React.SetStateAction<string>>;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function timestamp(): string {
  const date = new Date();
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decodeSvg(svg: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

async function rasterizeSvg(svg: string, mimeType: RasterMimeType): Promise<Blob | null> {
  const image = await decodeSvg(svg);
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth * 2;
  canvas.height = image.naturalHeight * 2;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => {
    canvas.toBlob(resolve, mimeType, mimeType === 'image/webp' ? 0.92 : undefined);
  });
}

/** Fully placed composition for static downloads (never a mid-scrub preview frame). */
export function renderSettledExportSvg(scene: SceneSpec, config: GeneratorConfig): string {
  return renderSceneToSvg(
    scene,
    createAnimationState(config, staticExportProgress(), {
      iconCssMotionEnabled: config.iconMode === 'animated',
    }),
    {
      seamless: config.seamless.enabled,
      seamlessMode: config.seamless.mode ?? 'gutter',
    },
  );
}

export function useExportActions(
  config: GeneratorConfig,
  configRef: ConfigState['configRef'],
  scene: SceneSpec,
  _svgOutput: string,
  notify: Notify,
) {
  const tileBaseName = config.seamless.enabled ? `pattern-${config.seed}` : `pattern-${config.seed}-${timestamp()}`;

  const settledSvg = useCallback(() => renderSettledExportSvg(scene, configRef.current), [configRef, scene]);

  const handleExportSvg = useCallback(() => {
    downloadBlob(new Blob([settledSvg()], { type: 'image/svg+xml' }), `${tileBaseName}.svg`);
  }, [settledSvg, tileBaseName]);

  const handleCopySvg = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(settledSvg());
      notify('SVG copied to clipboard.');
    } catch {
      notify('Clipboard unavailable. Use the SVG download instead.');
    }
  }, [notify, settledSvg]);

  const handleExportPng = useCallback(async () => {
    let pngBlob: Blob | null;
    try {
      pngBlob = await rasterizeSvg(settledSvg(), 'image/png');
    } catch {
      notify('PNG export failed: SVG could not be rendered.');
      return;
    }
    if (!isRasterBlob(pngBlob, 'image/png')) {
      notify('PNG export failed: canvas is unavailable.');
      return;
    }
    downloadBlob(pngBlob, `${tileBaseName}.png`);
  }, [notify, settledSvg, tileBaseName]);

  const handleExportWebP = useCallback(async () => {
    let webpBlob: Blob | null;
    try {
      webpBlob = await rasterizeSvg(settledSvg(), 'image/webp');
    } catch {
      notify('WebP export failed: SVG could not be rendered.');
      return;
    }
    if (!isRasterBlob(webpBlob, 'image/webp')) {
      notify('WebP export is not supported by this browser.');
      return;
    }
    downloadBlob(webpBlob, `${tileBaseName}.webp`);
  }, [notify, settledSvg, tileBaseName]);

  const hasAnimatedExport = isAnimatedExportRelevant(config);

  const handleExportAnimatedSvg = useCallback(() => {
    if (!hasAnimatedExport) {
      notify('Enable motion before exporting an animated asset.');
      return;
    }
    const animatedSvg = renderAnimatedSvg(scene, config);
    downloadBlob(new Blob([animatedSvg], { type: 'image/svg+xml' }), `pattern-${config.seed}-animated.svg`);
    notify('Animated SVG exported.');
  }, [config, hasAnimatedExport, notify, scene]);

  const handleExportWebM = useCallback(async () => {
    if (!hasAnimatedExport) {
      notify('Enable motion before exporting a video.');
      return;
    }
    if (!canExportWebM()) {
      notify('WebM export is unavailable in this browser. Use animated SVG instead.');
      return;
    }
    notify('Rendering WebM in real time. Keep this tab active.');
    try {
      const animation = renderAnimationFrames(scene, config, { framesPerSecond: 24, maxFrames: 121 });
      const webmBlob = await recordAnimationWebM(animation);
      downloadBlob(webmBlob, `pattern-${config.seed}-animated.webm`);
      notify('WebM exported.');
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'The recording failed.';
      notify(`WebM export failed: ${detail}`);
    }
  }, [config, hasAnimatedExport, notify, scene]);

  const seamlessCss = createSeamlessCssSnippet({
    backgroundColor: config.canvas.background,
    ...getCanvasSize(scene.grid),
    imageUrl: `./${tileBaseName}.svg`,
  });

  const handleCopyCss = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(seamlessCss);
      notify(`CSS copied. Keep ${tileBaseName}.svg beside the stylesheet.`);
    } catch {
      notify('Clipboard unavailable. Download the CSS file instead.');
    }
  }, [notify, seamlessCss, tileBaseName]);

  const handleExportCss = useCallback(() => {
    downloadBlob(new Blob([seamlessCss], { type: 'text/css' }), `${tileBaseName}.css`);
  }, [seamlessCss, tileBaseName]);

  const handleExportPdf = useCallback(() => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      notify('PDF export blocked. Allow popups and try again.');
      return;
    }
    const background = getPaletteById(config.paletteId)?.colors.canvasBg ?? '#0a0a0a';
    printWindow.document.write(`<!doctype html><html><head><style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { display: flex; align-items: center; justify-content: center; min-height: 100vh; background: ${background}; }
svg { max-width: 100%; max-height: 100vh; }
@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head><body>${settledSvg()}</body></html>`);
    printWindow.document.title = `Pattern - ${config.seed}`;
    printWindow.document.close();
    printWindow.addEventListener('load', () => printWindow.print(), { once: true });
  }, [config.paletteId, config.seed, notify, settledSvg]);

  const handleExportJson = useCallback(() => {
    downloadBlob(
      new Blob([JSON.stringify(scene, null, 2)], { type: 'application/json' }),
      `scene-${config.seed}-${timestamp()}.json`,
    );
  }, [config.seed, scene]);

  const handleShare = useCallback(async () => {
    // Share links open the chrome-free preview; recipients can enter the editor from there.
    const url = encodeConfigToUrl(configRef.current, { shareView: true });
    try {
      await navigator.clipboard.writeText(url);
      notify('Share URL copied to clipboard.');
    } catch {
      window.history.replaceState(null, '', url);
      notify('Share URL placed in the address bar.');
    }
  }, [configRef, notify]);

  return {
    handleCopyCss,
    handleCopySvg,
    handleExportCss,
    handleExportAnimatedSvg,
    handleExportJson,
    handleExportPdf,
    handleExportPng,
    handleExportSvg,
    handleExportWebM,
    handleExportWebP,
    hasAnimatedExport,
    handleShare,
  };
}
