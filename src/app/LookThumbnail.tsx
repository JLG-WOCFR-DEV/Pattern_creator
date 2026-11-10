import { memo, useEffect, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig } from '../generator/types.js';
import { workspaceStyles } from '../styles/workspace.stylex';
import { applyUsagePreset, type UsagePreset } from './usage-presets.js';
import { lookApplicationLocks } from './look-palette-preference.js';
import { generateSceneWithPacks } from './icon-pack-runtime.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { createGalleryThumbnail } from '../templates/gallery-manager.js';

export const LookThumbnail = memo(function LookThumbnail({
  config,
  preset,
  keepPalette = false,
}: {
  config: GeneratorConfig;
  preset: UsagePreset;
  /** Mirrors the look toggle so the thumbnail shows what a click will produce. */
  keepPalette?: boolean;
}) {
  const [source, setSource] = useState('');
  useEffect(() => {
    let cancelled = false;
    const next = applyUsagePreset(config, preset, { lockedFields: lookApplicationLocks(keepPalette) }).config;
    void generateSceneWithPacks(next)
      .then((scene) => createGalleryThumbnail(renderSettledExportSvg(scene, next)))
      .then((thumbnail) => {
        if (!cancelled)
          setSource(
            thumbnail.startsWith('data:')
              ? thumbnail
              : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(thumbnail)}`,
          );
      })
      .catch(() => {
        if (!cancelled) setSource('');
      });
    return () => {
      cancelled = true;
    };
  }, [config, preset, keepPalette]);
  return source ? (
    <img alt="" src={source} {...stylex.props(workspaceStyles.lookSwatch)} />
  ) : (
    <span aria-hidden="true" {...stylex.props(workspaceStyles.lookSwatch)} />
  );
});
