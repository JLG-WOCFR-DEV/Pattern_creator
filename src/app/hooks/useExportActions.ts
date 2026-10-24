import { useCallback } from 'react';
import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';
import { resolveDocumentPalette } from '../../templates/document-resources.js';
import { createProjectFile, parseProjectFile } from '../../templates/project-file.js';
import { getBrandPreviewLogo, setBrandPreviewLogo } from '../../brand-kit/preview-logo.js';
import { createSeamlessCssSnippet } from '../../renderers/svg/seamless.js';
import { isAnimatedExportRelevant, renderAnimatedSvg } from '../../renderers/animation/animated-svg.js';
import { useVideoExport } from './useVideoExport.js';
import { useRasterExport } from './useRasterExport.js';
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

  const { rasterExport, startRasterExport, cancelRasterExport } = useRasterExport(configRef, notify);
  const handleExportPng = useCallback((scale = 1) => startRasterExport('png', scale), [startRasterExport]);
  const handleExportWebP = useCallback((scale = 1) => startRasterExport('webp', scale), [startRasterExport]);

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

  const { videoExport, startVideoExport, cancelVideoExport } = useVideoExport(configRef, downloadBlob, notify);
  const handleExportWebM = useCallback(() => startVideoExport('webm'), [startVideoExport]);
  const handleExportMp4 = useCallback(() => startVideoExport('mp4'), [startVideoExport]);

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
    rasterExport,
    cancelRasterExport,
    videoExport,
    cancelVideoExport,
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
    handleExportMp4,
    handleExportWebP,
    hasAnimatedExport,
    handleShare,
  };
}
