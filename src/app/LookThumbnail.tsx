import { memo, useEffect, useMemo, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { GeneratorConfig } from '../generator/types.js';
import { workspaceStyles } from '../styles/workspace.stylex';
import type { UsagePreset } from './usage-presets.js';
import { lookThumbnailConfig, lookThumbnailKey, lookThumbnails } from './look-thumbnails.js';

/**
 * A look card image. It re-renders only when its image key changes (seed,
 * motifs, icon pack, a kept palette…), not on Motion or Craft slider edits.
 * Results are cached across cards and grid toggles; a superseded request is
 * aborted, and the previous image stays visible until the new one is ready.
 */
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
  const thumbnailConfig = useMemo(
    () => lookThumbnailConfig(config, preset, keepPalette),
    [config, preset, keepPalette],
  );
  const key = useMemo(() => lookThumbnailKey(thumbnailConfig), [thumbnailConfig]);
  const latestConfig = useRef(thumbnailConfig);
  const [image, setImage] = useState(() => ({ key, source: lookThumbnails.peek(key) ?? '' }));

  useEffect(() => {
    latestConfig.current = thumbnailConfig;
  }, [thumbnailConfig]);

  useEffect(() => {
    const cached = lookThumbnails.peek(key);
    if (cached !== undefined) {
      // oxlint-disable-next-line react/set-state-in-effect -- Cache hit for a new key: show it without a render pass.
      setImage((current) => (current.key === key ? current : { key, source: cached }));
      return;
    }
    const controller = new AbortController();
    lookThumbnails.request(latestConfig.current, key, controller.signal).then(
      (source) => {
        if (!controller.signal.aborted) setImage({ key, source });
      },
      (error: unknown) => {
        if (!controller.signal.aborted && !(error instanceof DOMException && error.name === 'AbortError'))
          setImage({ key, source: '' });
      },
    );
    return () => controller.abort();
  }, [key]);

  return image.source ? (
    <img alt="" src={image.source} {...stylex.props(workspaceStyles.lookSwatch)} />
  ) : (
    <span aria-hidden="true" {...stylex.props(workspaceStyles.lookSwatch)} />
  );
});
