import { useCallback } from 'react';
import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';
import { resolveDocumentPalette } from '../../templates/document-resources.js';
import { createProjectFile, parseProjectFile } from '../../templates/project-file.js';
import { getBrandPreviewLogo, setBrandPreviewLogo } from '../../brand-kit/preview-logo.js';
import { createSeamlessCssSnippet } from '../../renderers/svg/seamless.js';
import {
  isAnimatedExportRelevant,
  renderAnimatedSvg,
  renderAnimationFrames,
} from '../../renderers/animation/animated-svg.js';
import { canExportWebM, recordAnimationWebM } from '../../renderers/animation/webm.js';
import { isRasterBlob, type RasterMimeType } from '../../export/raster.js';
import { DEFAULT_CONFIG } from '../app-config.js';
import { encodeConfigToUrl } from '../../templates/url-share.js';
import { renderSettledExportSvg } from '../../renderers/svg/settled-export.js';
import { exportBaseName, formatExportTimestamp } from '../export-names.js';
import type { ConfigState } from './useConfigState.js';
import { generateSceneWithPacks } from '../icon-pack-runtime.js';

export { renderSettledExportSvg };

type Notify = React.Dispatch<React.SetStateAction<string>>;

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

async function rasterizeSvg(svg: string, mimeType: RasterMimeType, scale = 1): Promise<Blob | null> {
  const image = await decodeSvg(svg);
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth * scale;
  canvas.height = image.naturalHeight * scale;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => {
    canvas.toBlob(resolve, mimeType, mimeType === 'image/webp' ? 0.92 : undefined);
  });
}

export function useExportActions(
  config: GeneratorConfig,
  configRef: ConfigState['configRef'],
  _scene: SceneSpec,
  _svgOutput: string,
  notify: Notify,
  commitConfig: ConfigState['commitConfig'],
) {
  const tileBaseName = exportBaseName(config);

  const currentScene = useCallback(() => generateSceneWithPacks(configRef.current), [configRef]);

  const settledSvg = useCallback(async () => {
    const current = configRef.current;
    return renderSettledExportSvg(await currentScene(), current);
  }, [configRef, currentScene]);

  const handleExportSvg = useCallback(async () => {
    downloadBlob(new Blob([await settledSvg()], { type: 'image/svg+xml' }), `${tileBaseName}.svg`);
  }, [settledSvg, tileBaseName]);

  const handleCopySvg = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(await settledSvg());
      notify('SVG copied to clipboard.');
    } catch {
      notify('Clipboard unavailable. Use the SVG download instead.');
    }
  }, [notify, settledSvg]);

  const handleExportPng = useCallback(
    async (scale = 1) => {
      let pngBlob: Blob | null;
      try {
        pngBlob = await rasterizeSvg(await settledSvg(), 'image/png', scale);
      } catch {
        notify('PNG export failed: SVG could not be rendered.');
        return;
      }
      if (!isRasterBlob(pngBlob, 'image/png')) {
        notify('PNG export failed: canvas is unavailable.');
        return;
      }
      downloadBlob(pngBlob, `${tileBaseName}.png`);
      notify('PNG exported.');
    },
    [notify, settledSvg, tileBaseName],
  );

  const handleExportWebP = useCallback(
    async (scale = 1) => {
      let webpBlob: Blob | null;
      try {
        webpBlob = await rasterizeSvg(await settledSvg(), 'image/webp', scale);
      } catch {
        notify('WebP export failed: SVG could not be rendered.');
        return;
      }
      if (!isRasterBlob(webpBlob, 'image/webp')) {
        notify('WebP export is not supported by this browser.');
        return;
      }
      downloadBlob(webpBlob, `${tileBaseName}.webp`);
      notify('WebP exported.');
    },
    [notify, settledSvg, tileBaseName],
  );

  const hasAnimatedExport = isAnimatedExportRelevant(config);

  const handleExportAnimatedSvg = useCallback(async () => {
    if (!hasAnimatedExport) {
      notify('Enable motion before exporting an animated asset.');
      return;
    }
    const current = configRef.current;
    const animatedSvg = renderAnimatedSvg(await currentScene(), current);
    downloadBlob(new Blob([animatedSvg], { type: 'image/svg+xml' }), `pattern-${current.seed}-animated.svg`);
    notify('Animated SVG exported.');
  }, [configRef, currentScene, hasAnimatedExport, notify]);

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
      const current = configRef.current;
      const animation = renderAnimationFrames(await currentScene(), current, { framesPerSecond: 24, maxFrames: 121 });
      const webmBlob = await recordAnimationWebM(animation);
      downloadBlob(webmBlob, `pattern-${current.seed}-animated.webm`);
      notify('WebM exported.');
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'The recording failed.';
      notify(`WebM export failed: ${detail}`);
    }
  }, [configRef, currentScene, hasAnimatedExport, notify]);

  const seamlessCss = createSeamlessCssSnippet({
    backgroundColor: config.canvas.background,
    width: config.canvas.width,
    height: config.canvas.height,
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

  const handleExportPdf = useCallback(async () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      notify('PDF export blocked. Allow popups and try again.');
      return;
    }
    const background = resolveDocumentPalette(configRef.current).colors.canvasBg;
    const svg = await settledSvg();
    printWindow.document.write(`<!doctype html><html><head><style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { display: flex; align-items: center; justify-content: center; min-height: 100vh; background: ${background}; }
svg { max-width: 100%; max-height: 100vh; }
@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head><body>${svg}</body></html>`);
    printWindow.document.title = `Pattern - ${config.seed}`;
    printWindow.document.close();
    printWindow.addEventListener('load', () => printWindow.print(), { once: true });
  }, [configRef, config.seed, notify, settledSvg]);

  const handleExportJson = useCallback(
    (includeLogo = false) => {
      const current = configRef.current;
      downloadBlob(
        new Blob([JSON.stringify(createProjectFile(current, includeLogo ? getBrandPreviewLogo() : null), null, 2)], {
          type: 'application/json',
        }),
        `project-${current.seed}-${formatExportTimestamp(new Date())}.pattern.json`,
      );
    },
    [configRef],
  );

  const handleImportProject = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      try {
        if (file.size > 8_000_000) throw new Error('Project file exceeds 8 MB.');
        const imported = parseProjectFile(await file.text(), DEFAULT_CONFIG);
        // Finish validation and rendering before changing the active creation or storage.
        renderSettledExportSvg(await generateSceneWithPacks(imported.config), imported.config);
        commitConfig(imported.config);
        setBrandPreviewLogo(imported.logo?.logo, imported.logo?.corner);
        notify('Project opened. Your palette and motif libraries are preserved.');
      } catch (error) {
        notify(`Project could not be opened. ${error instanceof Error ? error.message : 'Invalid file.'}`);
      }
    },
    [commitConfig, notify],
  );

  const handleShare = useCallback(async () => {
    // Share links open the chrome-free preview; recipients can enter the editor from there.
    const url = encodeConfigToUrl(configRef.current, { shareView: true, defaults: DEFAULT_CONFIG });
    if (!url) {
      notify('This creation is too large for a link. Download the project file to share its colors and motifs.');
      return;
    }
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
    handleImportProject,
    handleExportPdf,
    handleExportPng,
    handleExportSvg,
    handleExportWebM,
    handleExportWebP,
    hasAnimatedExport,
    handleShare,
  };
}
