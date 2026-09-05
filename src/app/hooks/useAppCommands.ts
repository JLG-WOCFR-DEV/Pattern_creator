import { useCallback } from 'react';
import type { GeneratorConfig } from '../../generator/types.js';
import { generateSceneWithPacks } from '../icon-pack-runtime.js';
import { createRandomSeed } from '../random-seed.js';
import { generateVariation } from '../../generator/variation.js';
import { getAllPalettes, getPalette, getPaletteById } from '../../palettes/palette-manager.js';
import type { GallerySnapshot } from '../../templates/gallery-manager.js';
import type { ConfigTemplate } from '../../templates/template-manager.js';
import type { ConfigState } from './useConfigState.js';

interface AppCommandOptions {
  closeComparator: () => void;
  commitConfig: ConfigState['commitConfig'];
  config: GeneratorConfig;
  configRef: ConfigState['configRef'];
  handleTransition: () => void;
  setAnimationProgress: (progress: number) => void;
  setScene: ConfigState['setScene'];
  setStatusMessage: (message: string) => void;
}

export function useAppCommands({
  closeComparator,
  commitConfig,
  config,
  configRef,
  handleTransition,
  setAnimationProgress,
  setScene,
  setStatusMessage,
}: AppCommandOptions) {
  const regenerate = useCallback(() => {
    void generateSceneWithPacks(configRef.current).then(setScene);
    handleTransition();
  }, [configRef, handleTransition, setScene]);

  const randomSeed = useCallback(() => {
    const seed = createRandomSeed();
    commitConfig(generateVariation(configRef.current, seed));
    handleTransition();
  }, [commitConfig, configRef, handleTransition]);

  const loadTemplate = useCallback(
    (template: ConfigTemplate) => {
      commitConfig(template.config);
      setAnimationProgress(1);
    },
    [commitConfig, setAnimationProgress],
  );

  const loadSnapshot = useCallback(
    (snapshot: GallerySnapshot) => {
      commitConfig(snapshot.config);
      setAnimationProgress(1);
    },
    [commitConfig, setAnimationProgress],
  );

  const copySeed = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(config.seed);
      setStatusMessage('Seed copied to clipboard.');
    } catch {
      setStatusMessage('Clipboard unavailable.');
    }
  }, [config.seed, setStatusMessage]);

  const nextPalette = useCallback(() => {
    const palettes = getAllPalettes();
    const index = palettes.findIndex((palette) => palette.id === configRef.current.paletteId);
    const next = palettes[(index + 1) % palettes.length]!;
    const current = configRef.current;
    commitConfig({
      ...current,
      paletteId: next.id,
      resources: { ...current.resources, palette: next, icons: current.resources?.icons ?? [] },
    });
  }, [commitConfig, configRef]);

  const selectPalette = useCallback(
    (paletteId: string) => {
      const current = configRef.current;
      const palette =
        getPaletteById(paletteId) ??
        (current.resources?.palette.id === paletteId ? current.resources.palette : getPalette(paletteId));
      commitConfig({
        ...current,
        paletteId,
        resources: { ...current.resources, palette, icons: current.resources?.icons ?? [] },
      });
    },
    [commitConfig, configRef],
  );

  const chooseVariant = useCallback(
    (nextConfig: GeneratorConfig) => {
      commitConfig(nextConfig);
      closeComparator();
      setStatusMessage(`Variant ${nextConfig.seed} selected.`);
    },
    [closeComparator, commitConfig, setStatusMessage],
  );

  return { chooseVariant, copySeed, loadSnapshot, loadTemplate, nextPalette, randomSeed, regenerate, selectPalette };
}
