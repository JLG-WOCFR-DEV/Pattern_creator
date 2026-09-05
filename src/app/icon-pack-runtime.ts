import type { GeneratorConfig, SceneSpec } from '../generator/types.js';
import { generateScene } from '../generator/generateScene.js';
import { registerCustomPatterns, replaceCustomPatternGroup } from '../patterns/index.js';
import { createCustomPattern } from '../patterns/custom-patterns.js';
import { getImportedIcons } from '../utils/svg-parser.js';

let phosphorReady = false;
let itshoverReady = false;
let phosphorPromise: Promise<void> | null = null;
let itshoverPromise: Promise<void> | null = null;

export function syncImportedPatterns(): void {
  replaceCustomPatternGroup(
    'imported-icons',
    getImportedIcons().map((icon) => createCustomPattern(icon)),
  );
}

export function configNeedsPhosphorPack(enabledPatterns: readonly string[]): boolean {
  return enabledPatterns.some((id) => id.startsWith('phosphor-'));
}

export function configNeedsItsHoverPack(enabledPatterns: readonly string[]): boolean {
  return enabledPatterns.some((id) => id.startsWith('itshover-'));
}

export function iconPacksReadyForConfig(config: Pick<GeneratorConfig, 'enabledPatterns'>): boolean {
  const needsPhosphor = configNeedsPhosphorPack(config.enabledPatterns);
  const needsItsHover = configNeedsItsHoverPack(config.enabledPatterns);
  return (!needsPhosphor || phosphorReady) && (!needsItsHover || itshoverReady);
}

/** Idempotent. Loads Phosphor SVG payloads and registers `phosphor-*` patterns. */
export function ensurePhosphorPatternsRegistered(): Promise<void> {
  if (phosphorReady) return Promise.resolve();
  phosphorPromise ??= (async () => {
    const [{ loadPhosphorIcons }, { createPhosphorPattern }] = await Promise.all([
      import('../assets/phosphor-icons.js'),
      import('../patterns/custom-patterns.js'),
    ]);
    const icons = loadPhosphorIcons().filter((icon) => icon.categories?.includes('system') ?? false);
    registerCustomPatterns(icons.map((icon) => createPhosphorPattern(icon)));
    phosphorReady = true;
  })();
  return phosphorPromise;
}

/** Idempotent. Loads ItsHover payloads and registers `itshover-*` patterns. */
export function ensureItsHoverPatternsRegistered(): Promise<void> {
  if (itshoverReady) return Promise.resolve();
  itshoverPromise ??= (async () => {
    const [{ ITSHOVER_ICONS }, { createAnimatedPattern }] = await Promise.all([
      import('../assets/itshover-icons.js'),
      import('../patterns/custom-patterns.js'),
    ]);
    registerCustomPatterns(ITSHOVER_ICONS.map((icon) => createAnimatedPattern(icon)));
    itshoverReady = true;
  })();
  return itshoverPromise;
}

/** Loads only the packs referenced by `enabledPatterns`. No-op when none are needed. */
export async function ensureIconPacksForConfig(config: Pick<GeneratorConfig, 'enabledPatterns'>): Promise<void> {
  const tasks: Promise<void>[] = [];
  if (configNeedsPhosphorPack(config.enabledPatterns)) tasks.push(ensurePhosphorPatternsRegistered());
  if (configNeedsItsHoverPack(config.enabledPatterns)) tasks.push(ensureItsHoverPatternsRegistered());
  if (tasks.length === 0) return;
  await Promise.all(tasks);
}

/** Generate after any referenced icon packs are registered. Built-in-only configs stay sync-fast. */
export async function generateSceneWithPacks(config: GeneratorConfig): Promise<SceneSpec> {
  await ensureIconPacksForConfig(config);
  return generateScene(config);
}
