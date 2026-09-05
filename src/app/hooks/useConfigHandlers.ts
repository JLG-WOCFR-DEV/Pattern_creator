import { useCallback, useMemo } from 'react';
import type { GeneratorConfig, GradientStop } from '../../generator/types.js';
import { setPatternsEnabledInConfig, togglePatternInConfig } from '../../templates/pattern-set.js';
import { normalizeGradientStops } from '../../utils/gradient-stops.js';
import type { ConfigHandlers } from '../panels/config-types.js';
import type { ConfigState } from './useConfigState.js';
import type { ConfigEditLifecycle } from '../config-edit-transaction.js';

type UseConfigHandlersResult = {
  handlers: ConfigHandlers;
  togglePattern: (patternId: string) => void;
  setPatternsEnabled: (patternIds: readonly string[], enabled: boolean) => void;
};

export function useConfigHandlers(
  configRef: ConfigState['configRef'],
  commitConfig: ConfigState['commitConfig'],
  configEdit: ConfigEditLifecycle,
): UseConfigHandlersResult {
  const updateConfig = useCallback(
    <K extends keyof GeneratorConfig>(key: K, value: GeneratorConfig[K]) => {
      commitConfig({ ...configRef.current, [key]: value });
    },
    [commitConfig, configRef],
  );

  const updateNested = useCallback(
    (section: 'grid' | 'density' | 'text' | 'cellBackground' | 'cellAnimation', key: string, value: unknown) => {
      commitConfig({
        ...configRef.current,
        [section]: { ...configRef.current[section], [key]: value },
      });
    },
    [commitConfig, configRef],
  );

  const updateVisualDepth = useCallback(
    (key: string, value: unknown) => {
      commitConfig({
        ...configRef.current,
        visualDepth: { ...configRef.current.visualDepth, [key]: value },
      });
    },
    [commitConfig, configRef],
  );

  const updateGradientOverlay = useCallback(
    (key: string, value: unknown) => {
      const visualDepth = configRef.current.visualDepth;
      commitConfig({
        ...configRef.current,
        visualDepth: {
          ...visualDepth,
          gradientOverlay: { ...visualDepth.gradientOverlay, [key]: value },
        },
      });
    },
    [commitConfig, configRef],
  );

  const updateGradientSpec = useCallback(
    (key: string, value: unknown) => {
      const visualDepth = configRef.current.visualDepth;
      const gradientOverlay = visualDepth.gradientOverlay;
      commitConfig({
        ...configRef.current,
        visualDepth: {
          ...visualDepth,
          gradientOverlay: {
            ...gradientOverlay,
            spec: { ...gradientOverlay.spec, [key]: value },
          },
        },
      });
    },
    [commitConfig, configRef],
  );

  const updateGradientStop = useCallback(
    (index: number, key: string, value: unknown) => {
      const visualDepth = configRef.current.visualDepth;
      const gradientOverlay = visualDepth.gradientOverlay;
      const stops: GradientStop[] = [...gradientOverlay.spec.stops];
      stops[index] = { ...(stops[index] ?? { color: 'accentA', offset: 0 }), [key]: value };
      commitConfig({
        ...configRef.current,
        visualDepth: {
          ...visualDepth,
          gradientOverlay: {
            ...gradientOverlay,
            spec: { ...gradientOverlay.spec, stops: normalizeGradientStops(stops) },
          },
        },
      });
    },
    [commitConfig, configRef],
  );

  const setGradientStops = useCallback(
    (stops: GradientStop[]) => {
      const visualDepth = configRef.current.visualDepth;
      const gradientOverlay = visualDepth.gradientOverlay;
      commitConfig({
        ...configRef.current,
        visualDepth: {
          ...visualDepth,
          gradientOverlay: {
            ...gradientOverlay,
            spec: { ...gradientOverlay.spec, stops: normalizeGradientStops(stops) },
          },
        },
      });
    },
    [commitConfig, configRef],
  );

  const updateShadow = useCallback(
    (section: 'blockShadow' | 'textShadow', key: string, value: unknown) => {
      const visualDepth = configRef.current.visualDepth;
      commitConfig({
        ...configRef.current,
        visualDepth: { ...visualDepth, [section]: { ...visualDepth[section], [key]: value } },
      });
    },
    [commitConfig, configRef],
  );

  const updateLayer = useCallback(
    (layerId: string, key: string, value: unknown) => {
      commitConfig({
        ...configRef.current,
        layers: configRef.current.layers.map((layer) => (layer.id === layerId ? { ...layer, [key]: value } : layer)),
      });
    },
    [commitConfig, configRef],
  );

  const togglePattern = useCallback(
    (patternId: string) => {
      commitConfig(togglePatternInConfig(configRef.current, patternId));
    },
    [commitConfig, configRef],
  );

  const setPatternsEnabled = useCallback(
    (patternIds: readonly string[], enabled: boolean) => {
      commitConfig(setPatternsEnabledInConfig(configRef.current, patternIds, enabled));
    },
    [commitConfig, configRef],
  );

  const handlers = useMemo<ConfigHandlers>(
    () => ({
      configEdit,
      commitConfig,
      updateBlockShadow: (key, value) => updateShadow('blockShadow', key, value),
      updateCellAnimation: (key, value) => updateNested('cellAnimation', key, value),
      updateCellBackground: (key, value) => updateNested('cellBackground', key, value),
      updateConfig,
      updateDensity: (key, value) => updateNested('density', key, value),
      setGradientStops,
      updateGradientOverlay,
      updateGradientSpec,
      updateGradientStop,
      updateGrid: (key, value) => updateNested('grid', key, value),
      updateLayer,
      updateText: (key, value) => updateNested('text', key, value),
      updateTextShadow: (key, value) => updateShadow('textShadow', key, value),
      updateVisualDepth,
    }),
    [
      commitConfig,
      configEdit,
      updateConfig,
      setGradientStops,
      updateGradientOverlay,
      updateGradientSpec,
      updateGradientStop,
      updateLayer,
      updateNested,
      updateShadow,
      updateVisualDepth,
    ],
  );

  return { handlers, setPatternsEnabled, togglePattern };
}
