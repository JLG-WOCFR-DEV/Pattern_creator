import type { GeneratorConfig, SceneSpec } from '../generator/types.js';
import { generateScene } from '../generator/generateScene.js';
import { getPatternDefinition, registerCustomPatterns, replaceCustomPatternGroup } from '../patterns/index.js';
import { createCustomPattern } from '../patterns/custom-patterns.js';
import { getImportedIcons } from '../utils/svg-parser.js';

let phosphorReady = false;
let itshoverReady = false;
let phosphorPromise: Promise<void> | null = null;
let itshoverPromise: Promise<void> | null = null;
/** Lucide ids already looked up. Also covers ids the pack does not have, which must not be requested forever. */
const lucideLookedUp = new Set<string>();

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

type PatternUse = Pick<GeneratorConfig, 'enabledPatterns' | 'cellEdits'>;

/** Every pattern a creation draws: the enabled ones, and those kept in edited or pinned cells. */
function usedPatternIds(config: PatternUse): string[] {
  const edited = config.cellEdits?.flatMap(({ block }) => [block.patternId, block.overlayPatternId]) ?? [];
  return [...config.enabledPatterns, ...edited.filter((id) => id !== undefined)];
}

function missingLucideIds(ids: readonly string[]): string[] {
  return ids.filter((id) => id.startsWith('lucide-') && !lucideLookedUp.has(id));
}

export function iconPacksReadyForConfig(config: PatternUse): boolean {
  const used = usedPatternIds(config);
  const needsPhosphor = configNeedsPhosphorPack(used);
  const needsItsHover = configNeedsItsHoverPack(used);
  return (!needsPhosphor || phosphorReady) && (!needsItsHover || itshoverReady) && missingLucideIds(used).length === 0;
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

/** Loads the given `lucide-*` icons, and only the pack files that hold them. */
async function registerLucidePatterns(ids: readonly string[]): Promise<void> {
  const [{ LUCIDE_PACK }, { createPhosphorPattern }] = await Promise.all([
    import('../assets/lucide-icons.js'),
    import('../patterns/custom-patterns.js'),
  ]);
  const icons = (await LUCIDE_PACK.loadIcons?.(ids.map((id) => id.slice('lucide-'.length)))) ?? [];
  // The catalogue may have registered some meanwhile, with its rotation and flip options: keep those.
  registerCustomPatterns(
    icons.filter((icon) => !getPatternDefinition(icon.id)).map((icon) => createPhosphorPattern(icon)),
  );
  for (const id of ids) lucideLookedUp.add(id);
}

/** Loads only the packs the creation draws from. No-op when none are needed. */
export async function ensureIconPacksForConfig(config: PatternUse): Promise<void> {
  const used = usedPatternIds(config);
  const tasks: Promise<void>[] = [];
  if (configNeedsPhosphorPack(used)) tasks.push(ensurePhosphorPatternsRegistered());
  if (configNeedsItsHoverPack(used)) tasks.push(ensureItsHoverPatternsRegistered());
  const lucideIds = missingLucideIds(used);
  if (lucideIds.length > 0) tasks.push(registerLucidePatterns(lucideIds));
  if (tasks.length === 0) return;
  await Promise.all(tasks);
}

/** Generate after any referenced icon packs are registered. Built-in-only configs stay sync-fast. */
export async function generateSceneWithPacks(config: GeneratorConfig): Promise<SceneSpec> {
  await ensureIconPacksForConfig(config);
  return generateScene(config);
}
