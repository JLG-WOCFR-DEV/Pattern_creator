import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';
import { generateScene } from '../../generator/generateScene.js';
import { createFirstVisitConfig } from '../usage-presets.js';
import {
  generateSceneWithPacks,
  iconPacksReadyForConfig,
  ensureIconPacksForConfig,
  syncImportedPatterns,
} from '../icon-pack-runtime.js';
import { loadConfig, saveConfig } from '../../templates/config-persistence.js';
import { externalDraft as readExternalDraft, subscribeExternalStorage } from '../storage-sync.js';
import { clearUrlHash, decodeConfigFromUrl, isShareViewMode } from '../../templates/url-share.js';
import { pushHistory, takeRedo, takeUndo } from '../config-history.js';
import { createConfigEditTransaction, requiresSceneRegeneration } from '../config-edit-transaction.js';

export interface ConfigState {
  fromSharedLink: boolean;
  /** Another tab saved a different draft; this tab's saves are held until the user chooses. */
  externalDraft: GeneratorConfig | null;
  /** Load the other tab's draft as one undoable edit. */
  loadExternalDraft: () => void;
  /** Keep this tab's document; the other tab's draft becomes the recovery copy. */
  keepLocalDraft: () => void;
  canRedo: boolean;
  canUndo: boolean;
  beginConfigEdit: () => void;
  cancelConfigEdit: () => void;
  commitConfig: (next: GeneratorConfig) => void;
  completeConfigEdit: () => void;
  config: GeneratorConfig;
  configRef: React.RefObject<GeneratorConfig>;
  redo: () => void;
  regenerateScene: () => void;
  scene: SceneSpec;
  setScene: React.Dispatch<React.SetStateAction<SceneSpec>>;
  undo: () => void;
}

export function useConfigState(defaultConfig: GeneratorConfig): ConfigState {
  const [sharedConfig] = useState(() => decodeConfigFromUrl(defaultConfig));
  const fromSharedLink = sharedConfig !== null;
  const [initialConfig] = useState<GeneratorConfig>(() => {
    const initial = sharedConfig ?? loadConfig(defaultConfig) ?? createFirstVisitConfig(defaultConfig);
    syncImportedPatterns();
    void ensureIconPacksForConfig(initial);
    return initial;
  });
  const [config, setConfig] = useState(initialConfig);
  const [scene, setScene] = useState<SceneSpec>(() => generateScene(initialConfig));
  const [history, setHistory] = useState<GeneratorConfig[]>([]);
  const [future, setFuture] = useState<GeneratorConfig[]>([]);
  const configRef = useRef(config);
  const historyRef = useRef(history);
  const futureRef = useRef(future);
  const sceneTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sceneGenRef = useRef(0);
  const [configEdit] = useState(createConfigEditTransaction);
  const [externalDraft, setExternalDraft] = useState<GeneratorConfig | null>(null);
  const holdSavesRef = useRef(false);
  /** Never overwrite another tab's draft silently: while a conflict is open, nothing is written. */
  const persist = useCallback((next: GeneratorConfig) => {
    if (!holdSavesRef.current) saveConfig(next);
  }, []);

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
    // Viewing a shared creation must not replace the recipient's local draft.
    if (fromSharedLink && !isShareViewMode()) clearUrlHash();
    else if (!fromSharedLink) persist(configRef.current);
    return () => clearTimeout(sceneTimerRef.current);
  }, [fromSharedLink, persist]);

  useEffect(() => {
    if (iconPacksReadyForConfig(configRef.current)) return;
    applyGeneratedScene(configRef.current);
  }, [applyGeneratedScene]);

  const commitConfig = useCallback(
    (next: GeneratorConfig) => {
      const previous = configRef.current;
      if (!configEdit.active) {
        setHistory((items) => pushHistory(items, previous));
        setFuture([]);
        persist(next);
      }
      configRef.current = next;
      setConfig(next);
      if (requiresSceneRegeneration(previous, next)) {
        clearTimeout(sceneTimerRef.current);
        sceneTimerRef.current = setTimeout(() => applyGeneratedScene(next), 16);
      }
    },
    [applyGeneratedScene, configEdit, persist],
  );

  const beginConfigEdit = useCallback(() => {
    configEdit.begin(configRef.current);
  }, [configEdit]);

  const completeConfigEdit = useCallback(() => {
    const baseline = configEdit.complete();
    if (baseline === null || baseline === configRef.current) return;
    setHistory((items) => pushHistory(items, baseline));
    setFuture([]);
    persist(configRef.current);
  }, [configEdit, persist]);

  const cancelConfigEdit = useCallback(() => {
    const baseline = configEdit.cancel();
    if (baseline === null) return;
    clearTimeout(sceneTimerRef.current);
    configRef.current = baseline;
    setConfig(baseline);
    persist(baseline);
    applyGeneratedScene(baseline);
  }, [applyGeneratedScene, configEdit, persist]);

  const undo = useCallback(() => {
    const next = takeUndo(historyRef.current, futureRef.current, configRef.current);
    if (!next) return;
    clearTimeout(sceneTimerRef.current);
    setHistory(next.history);
    setFuture(next.future);
    configRef.current = next.current;
    setConfig(next.current);
    persist(next.current);
    applyGeneratedScene(next.current);
  }, [applyGeneratedScene, persist]);

  const redo = useCallback(() => {
    const next = takeRedo(historyRef.current, futureRef.current, configRef.current);
    if (!next) return;
    clearTimeout(sceneTimerRef.current);
    setHistory(next.history);
    setFuture(next.future);
    configRef.current = next.current;
    setConfig(next.current);
    persist(next.current);
    applyGeneratedScene(next.current);
  }, [applyGeneratedScene, persist]);

  useEffect(() => {
    if (fromSharedLink) return;
    return subscribeExternalStorage((change) => {
      if (change.kind !== 'draft') return;
      const other = readExternalDraft(change.value, configRef.current, defaultConfig);
      if (!other) return;
      holdSavesRef.current = true;
      setExternalDraft(other);
    });
  }, [defaultConfig, fromSharedLink]);

  const loadExternalDraft = useCallback(() => {
    if (!externalDraft) return;
    holdSavesRef.current = false;
    setExternalDraft(null);
    commitConfig(externalDraft);
  }, [commitConfig, externalDraft]);

  const keepLocalDraft = useCallback(() => {
    holdSavesRef.current = false;
    setExternalDraft(null);
    // saveConfig moves the other tab's draft into the recovery copy before writing this one.
    saveConfig(configRef.current);
  }, []);

  const regenerateScene = useCallback(() => {
    clearTimeout(sceneTimerRef.current);
    applyGeneratedScene(configRef.current);
  }, [applyGeneratedScene]);

  return {
    fromSharedLink,
    externalDraft,
    loadExternalDraft,
    keepLocalDraft,
    beginConfigEdit,
    cancelConfigEdit,
    canRedo: future.length > 0,
    canUndo: history.length > 0,
    commitConfig,
    completeConfigEdit,
    config,
    configRef,
    redo,
    regenerateScene,
    scene,
    setScene,
    undo,
  };
}
