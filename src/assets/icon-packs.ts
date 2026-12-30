import type { ImportedIcon } from '../utils/svg-parser.js';
import { parseSvg } from '../utils/svg-parser.js';
import type { VectorPrimitive } from '../generator/types.js';

export type IconPack = {
  id: string;
  name: string;
  iconCount: number;
  categoryMap: Record<string, string[]>;
  /** Lazy-loads all icons in the pack. Returns stable references (cached after first call). */
  load(): ImportedIcon[];
  /** Returns icon names only (no parsing). */
  getIconNames(): string[];
  /**
   * Loads just the SVGs associated with a category. Eager packs omit this
   * method; consumers can fall back to `load()` for those packs.
   */
  loadCategory?(category: string): Promise<ImportedIcon[]>;
  /** Loads the named icons only, without the category metadata. Unknown names are left out. */
  loadIcons?(iconNames: readonly string[]): Promise<ImportedIcon[]>;
  /** Loads category metadata when it is intentionally kept out of the initial chunk. */
  loadMetadata?(): Promise<Record<string, string[]>>;
};

const packRegistry = new Map<string, IconPack>();

function svgPathToName(path: string): string {
  const filename = path.split('/').pop() ?? '';
  return filename.replace('.svg', '').replace(/-regular$/u, '');
}

export function registerIconPack(pack: IconPack): void {
  packRegistry.set(pack.id, pack);
}

export function getAllPacks(): IconPack[] {
  return [...packRegistry.values()];
}

/**
 * Creates an IconPack from a glob of SVG files (eager: true).
 * Parsing is deferred — SVG is parsed only on first access to primitives/viewBox.
 */
export function createEagerPack(
  id: string,
  name: string,
  svgGlob: Record<string, string>,
  categoryMap: Record<string, string[]>,
): IconPack {
  const parseCache = new Map<string, { primitives: VectorPrimitive[]; viewBox: { width: number; height: number } }>();

  function ensureParsed(iconName: string, svgString: string) {
    let cached = parseCache.get(iconName);
    if (!cached) {
      cached = parseSvg(svgString);
      parseCache.set(iconName, cached);
    }
    return cached;
  }

  const names = Object.keys(svgGlob).map(svgPathToName);
  let cachedIcons: ImportedIcon[] | null = null;

  return {
    id,
    name,
    get iconCount() {
      return names.length;
    },
    categoryMap,
    getIconNames: () => names,
    load: () => {
      if (cachedIcons) return cachedIcons;
      cachedIcons = Object.entries(svgGlob).map(([path, svgString]) => {
        const iconName = svgPathToName(path);
        return {
          id: `${id}-${iconName}`,
          name: iconName.replaceAll(/-/gu, ' ').replaceAll(/\b\w/gu, (c) => c.toUpperCase()),
          get primitives() {
            return ensureParsed(iconName, svgString).primitives;
          },
          get viewBox() {
            return ensureParsed(iconName, svgString).viewBox;
          },
          createdAt: Date.now(),
          categories: categoryMap[iconName],
        };
      });
      return cachedIcons;
    },
  };
}

/** Bucket of an icon in the generated loader manifest: its first character. */
function groupOf(iconName: string): string {
  const initial = iconName.charAt(0).toLowerCase();
  return /[a-z0-9]/u.test(initial) ? initial : 'other';
}

type LazySvgGroupLoader = () => Promise<Record<string, string>>;

/**
 * Creates a lazy pack from a small group-loader manifest. The metadata and
 * SVG groups can both remain out of the catalogue's initial bundle.
 */
export function createGroupedLazyPack(
  id: string,
  name: string,
  iconCount: number,
  iconNames: readonly string[],
  groupLoaders: Record<string, LazySvgGroupLoader>,
  metadataLoader: () => Promise<Record<string, string[]>>,
): IconPack {
  const categoryMap: Record<string, string[]> = {};
  const groupCache = new Map<string, Promise<Record<string, string>>>();
  const iconCache = new Map<string, ImportedIcon>();
  const categoryCache = new Map<string, Promise<ImportedIcon[]>>();
  let metadataPromise: Promise<Record<string, string[]>> | null = null;

  function loadMetadata() {
    if (!metadataPromise) {
      metadataPromise = metadataLoader().then((metadata) => {
        Object.assign(categoryMap, metadata);
        return categoryMap;
      });
    }
    return metadataPromise;
  }

  function loadGroup(group: string) {
    let cached = groupCache.get(group);
    if (!cached) {
      const loader = groupLoaders[group];
      if (!loader) throw new Error(`Missing Lucide loader group: ${group}`);
      cached = loader();
      groupCache.set(group, cached);
    }
    return cached;
  }

  function ensureIcon(iconName: string, svgString: string): ImportedIcon {
    const cached = iconCache.get(iconName);
    if (cached) return cached;

    let parsed: { primitives: VectorPrimitive[]; viewBox: { width: number; height: number } } | null = null;
    const parse = () => (parsed ??= parseSvg(svgString));
    const icon: ImportedIcon = {
      id: `${id}-${iconName}`,
      name: iconName.replaceAll(/-/gu, ' ').replaceAll(/\b\w/gu, (c) => c.toUpperCase()),
      get primitives() {
        return parse().primitives;
      },
      get viewBox() {
        return parse().viewBox;
      },
      createdAt: Date.now(),
      // Read late: an icon restored from a creation is cached before the metadata is loaded.
      get categories() {
        return categoryMap[iconName];
      },
    };
    iconCache.set(iconName, icon);
    return icon;
  }

  async function loadIcons(names: readonly string[]): Promise<ImportedIcon[]> {
    const groups = new Map<string, Record<string, string>>();
    await Promise.all(
      [...new Set(names.map(groupOf))]
        .filter((group) => groupLoaders[group])
        .map(async (group) => {
          groups.set(group, await loadGroup(group));
        }),
    );
    return names.flatMap((iconName) => {
      const svgString = groups.get(groupOf(iconName))?.[iconName];
      return svgString ? [ensureIcon(iconName, svgString)] : [];
    });
  }

  return {
    id,
    name,
    iconCount,
    categoryMap,
    getIconNames: () => [...iconNames],
    load: () => [...iconCache.values()],
    loadMetadata,
    loadIcons,
    loadCategory: (category) => {
      let cached = categoryCache.get(category);
      if (!cached) {
        cached = loadMetadata().then(async (metadata) => {
          const matchingIconNames = Object.keys(metadata).filter((iconName) => metadata[iconName]?.includes(category));
          const icons = await loadIcons(matchingIconNames);
          if (icons.length !== matchingIconNames.length) throw new Error(`Missing Lucide SVG in category: ${category}`);
          return icons;
        });
        categoryCache.set(category, cached);
      }
      return cached;
    },
  };
}
