import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';
import { generateScene } from '../../generator/generateScene.js';
import { applyUsagePreset } from '../usage-presets.js';
import { generateSceneWithPacks, iconPacksReadyForConfig, ensureIconPacksForConfig } from '../icon-pack-runtime.js';
import { loadConfig, saveConfig } from '../../templates/config-persistence.js';
import { clearUrlHash, decodeConfigFromUrl } from '../../templates/url-share.js';
import { createConfigEditTransaction, requiresSceneRegeneration } from '../config-edit-transaction.js';

export interface ConfigState {
  canRedo: boolean;
  canUndo: boolean;
  beginConfigEdit: () => void;
  cancelConfigEdit: () => void;
  commitConfig: (next: GeneratorConfig) => void;
  completeConfigEdit: () => void;
  config: GeneratorConfig;
  configRef: React.RefObject<GeneratorConfig>;
  redo: () => void;
  scene: SceneSpec;
  setScene: React.Dispatch<React.SetStateAction<SceneSpec>>;
  undo: () => void;
}

export function useConfigState(defaultConfig: GeneratorConfig): ConfigState {
  const [config, setConfig] = useState<GeneratorConfig>(() => {
    const initial =
      decodeConfigFromUrl(defaultConfig) ??
      loadConfig(defaultConfig) ??
      applyUsagePreset(defaultConfig, 'soft-dawn').config;
    void ensureIconPacksForConfig(initial);
    return initial;
  });
  const [scene, setScene] = useState<SceneSpec>(() => generateScene(config));
  const [history, setHistory] = useState<GeneratorConfig[]>([]);
  const [future, setFuture] = useState<GeneratorConfig[]>([]);
  const configRef = useRef(config);
  const historyRef = useRef(history);
  const futureRef = useRef(future);
  const sceneTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sceneGenRef = useRef(0);
  const [configEdit] = useState(createConfigEditTransaction);

  const applyGeneratedScene = useCallback((next: GeneratorConfig) => {
    const token = ++sceneGenRef.current;
    void generateSceneWithPacks(next).then((generated) => {
      if (token === sceneGenRef.current) setScene(generated);
    });
  }, []);

  useEffect(() => {
    configRef.current = config;
  }, [config]);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);
  useEffect(() => {
    futureRef.current = future;
  }, [future]);
  useEffect(() => {
    if (window.location.hash) clearUrlHash();
    saveConfig(configRef.current);
    return () => clearTimeout(sceneTimerRef.current);
  }, []);

  useEffect(() => {
    if (iconPacksReadyForConfig(configRef.current)) return;
    applyGeneratedScene(configRef.current);
  }, [applyGeneratedScene]);

  const commitConfig = useCallback(
    (next: GeneratorConfig) => {
      const previous = configRef.current;
      if (!configEdit.active) {
        setHistory((items) => [...items.slice(-49), previous]);
        setFuture([]);
        saveConfig(next);
      }
      configRef.current = next;
      setConfig(next);
      if (requiresSceneRegeneration(previous, next)) {
        clearTimeout(sceneTimerRef.current);
        sceneTimerRef.current = setTimeout(() => applyGeneratedScene(next), 16);
      }
    },
    [applyGeneratedScene, configEdit],
  );

  const beginConfigEdit = useCallback(() => {
    configEdit.begin(configRef.current);
  }, [configEdit]);

  const completeConfigEdit = useCallback(() => {
    const baseline = configEdit.complete();
    if (baseline === null || baseline === configRef.current) return;
    setHistory((items) => [...items.slice(-49), baseline]);
    setFuture([]);
    saveConfig(configRef.current);
  }, [configEdit]);

  const cancelConfigEdit = useCallback(() => {
    const baseline = configEdit.cancel();
    if (baseline === null) return;
    clearTimeout(sceneTimerRef.current);
    configRef.current = baseline;
    setConfig(baseline);
    saveConfig(baseline);
    applyGeneratedScene(baseline);
  }, [applyGeneratedScene, configEdit]);

  const undo = useCallback(() => {
    const items = historyRef.current;
    if (items.length === 0) return;
    const current = configRef.current;
    const previous = items.at(-1)!;
    setHistory(items.slice(0, -1));
    setFuture((futureItems) => [...futureItems, current]);
    configRef.current = previous;
    setConfig(previous);
    saveConfig(previous);
    applyGeneratedScene(previous);
  }, [applyGeneratedScene]);

  const redo = useCallback(() => {
    const items = futureRef.current;
    if (items.length === 0) return;
    const current = configRef.current;
    const next = items.at(-1)!;
    setHistory((historyItems) => [...historyItems, current]);
    setFuture(items.slice(0, -1));
    configRef.current = next;
    setConfig(next);
    saveConfig(next);
    applyGeneratedScene(next);
  }, [applyGeneratedScene]);

  return {
    beginConfigEdit,
    cancelConfigEdit,
    canRedo: future.length > 0,
    canUndo: history.length > 0,
    commitConfig,
    completeConfigEdit,
    config,
    configRef,
    redo,
    scene,
    setScene,
    undo,
  };
}
