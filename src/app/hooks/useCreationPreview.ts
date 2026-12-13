import { useEffect, useMemo, useState } from 'react';
import { injectBrandLogoMark } from '../../brand-kit/logo-placement.js';
import { getBrandPreviewLogo, subscribeBrandPreviewLogo, type BrandPreviewMark } from '../../brand-kit/preview-logo.js';
import { renderSeamlessPreviewSvg } from '../../renderers/svg/seamless.js';
import { getCanvasSize } from '../../generator/grid.js';
import { renderSettledExportSvg } from '../../renderers/svg/settled-export.js';
import { iconPacksReadyForConfig } from '../icon-pack-runtime.js';
import { previewMountKey, sceneBlockSignature } from '../../renderers/svg/preview-mount.js';
import { renderSceneToSvg } from '../../renderers/svg/SvgRenderer.js';
import { createAnimationState } from '../../renderers/animation/animation-state.js';
import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';

export function useCreationPreview(
  state: { config: GeneratorConfig; scene: SceneSpec },
  previewConfig: GeneratorConfig,
) {
  const activePalette = state.scene.palette;
  const [previewLogo, setPreviewLogo] = useState<BrandPreviewMark | null>(() => getBrandPreviewLogo());
  useEffect(() => subscribeBrandPreviewLogo(setPreviewLogo), []);
  const tileSize = getCanvasSize(state.scene.grid);
  const previewRepeats = state.config.seamless.enabled && state.config.seamless.preview ? 3 : 1;
  const mountKey = previewMountKey({
    sceneId: state.scene.id,
    seed: state.scene.seed,
    blocks: sceneBlockSignature(state.scene),
    canvas: `${tileSize.width}x${tileSize.height}:${state.scene.grid.cols}x${state.scene.grid.rows}:${state.scene.grid.cellSize}`,
    seamless: `${state.config.seamless.enabled}:${state.config.seamless.mode}:${state.config.seamless.preview}`,
    paletteId: JSON.stringify(state.scene.palette),
    phosphorWeight: state.config.phosphorWeight,
    iconMode: state.config.iconMode,
    atmosphere: JSON.stringify({
      visualDepth: previewConfig.visualDepth,
      backgroundMaterial: previewConfig.backgroundMaterial,
      maskOverlay: previewConfig.maskOverlay,
    }),
    logo: previewLogo ? `${previewLogo.logo.name}:${previewLogo.corner}:${previewLogo.logo.svg.length}` : '',
    packsReady: iconPacksReadyForConfig(state.config) ? '1' : '0',
    motionLoop: `${previewConfig.motion.loop.mode}:${previewConfig.motion.loop.tileTransition ?? 'wipe'}:${previewConfig.motion.loop.morphSpring ?? 'snappy'}:${previewConfig.motion.loop.intensity.toFixed(2)}:${previewConfig.motion.seed}`,
    pixelMotion: JSON.stringify(previewConfig.pixelMotion),
  });
  const previewTileSvg = useMemo(
    () =>
      renderSceneToSvg(state.scene, createAnimationState(previewConfig, 1), {
        seamless: state.config.seamless.enabled,
        seamlessMode: state.config.seamless.mode ?? 'gutter',
        previewDom: true,
      }),
    [state.config, state.scene, previewConfig],
  );
  const seamlessPreviewSvg = useMemo(() => {
    const wrapped =
      previewRepeats === 3 ? renderSeamlessPreviewSvg(previewTileSvg, tileSize.width, tileSize.height) : previewTileSvg;
    if (!previewLogo) return wrapped;
    return injectBrandLogoMark(wrapped, previewLogo.logo, { corner: previewLogo.corner });
  }, [previewLogo, previewRepeats, previewTileSvg, tileSize.height, tileSize.width]);
  const gallerySvg = useMemo(() => renderSettledExportSvg(state.scene, state.config), [state.config, state.scene]);
  const contextSvg = useMemo(
    () =>
      previewLogo
        ? injectBrandLogoMark(previewTileSvg, previewLogo.logo, { corner: previewLogo.corner })
        : previewTileSvg,
    [previewLogo, previewTileSvg],
  );
  return { activePalette, tileSize, previewRepeats, mountKey, seamlessPreviewSvg, gallerySvg, contextSvg };
}
