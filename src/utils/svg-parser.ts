import { cubicsToPathD, iconToCubics, type IconInput } from 'morphicons';
import { svgToIcon } from 'morphicons/adapters';
import type { VectorPrimitive } from '../generator/types.js';
import { reportPersistFailure, safeStorageGet, safeStorageSet } from './safe-storage.js';
import {
  finiteSvgNumber,
  sanitizeStrokeDasharray,
  sanitizeSvgPaint,
  sanitizeSvgPathData,
  sanitizeSvgPoints,
  sanitizeSvgTransform,
} from './svg-safety.js';

export type { VectorPrimitive };

interface SvgParseResult {
  primitives: VectorPrimitive[];
  width: number;
  height: number;
  viewBox: { width: number; height: number };
}

const LEAF_TAGS = new Set(['path', 'rect', 'circle', 'line', 'polygon', 'polyline']);
const CONTAINER_TAGS = new Set(['g', 'svg', 'symbol']);
const MAX_SOURCE_LENGTH = 1_000_000;
const MAX_PRIMITIVES = 2_000;
const MAX_DEPTH = 64;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionalNumber(value: unknown, min = -1_000_000, max = 1_000_000): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const number = finiteSvgNumber(value, Number.NaN, min, max);
  return Number.isFinite(number) ? number : undefined;
}

function readNumber(element: Element, name: string, fallback = 0, min = -1_000_000, max = 1_000_000): number {
  return finiteSvgNumber(element.getAttribute(name), fallback, min, max);
}

function readOptionalNumber(element: Element, name: string, min = -1_000_000, max = 1_000_000) {
  return optionalNumber(element.getAttribute(name), min, max);
}

function readPaint(element: Element, name: 'fill' | 'stroke'): string | undefined {
  const value = element.getAttribute(name);
  return value === null ? undefined : sanitizeSvgPaint(value);
}

function joinTransforms(own: string | undefined, parent: string | undefined): string | undefined {
  if (own && parent) return sanitizeSvgTransform(`${own} ${parent}`);
  return own ?? parent;
}

function sanitizePrimitive(value: unknown): VectorPrimitive | null {
  if (!isRecord(value) || typeof value.type !== 'string') return null;
  const transform = sanitizeSvgTransform(value.transform);
  const fill = typeof value.fill === 'string' ? sanitizeSvgPaint(value.fill) : undefined;
  const stroke = typeof value.stroke === 'string' ? sanitizeSvgPaint(value.stroke) : undefined;
  const strokeWidth = optionalNumber(value.strokeWidth, 0, 10_000);
  const opacity = optionalNumber(value.opacity, 0, 1);
  const shared = { fill, opacity, stroke, strokeWidth, transform };

  switch (value.type) {
    case 'path': {
      const d = sanitizeSvgPathData(value.d);
      if (!d) return null;
      const strokeLinecap = ['round', 'square', 'butt'].includes(String(value.strokeLinecap))
        ? (value.strokeLinecap as 'round' | 'square' | 'butt')
        : undefined;
      return { type: 'path', d, ...shared, strokeLinecap };
    }
    case 'rect':
      return {
        type: 'rect',
        x: finiteSvgNumber(value.x),
        y: finiteSvgNumber(value.y),
        width: finiteSvgNumber(value.width, 0, 0),
        height: finiteSvgNumber(value.height, 0, 0),
        rx: optionalNumber(value.rx, 0),
        ...shared,
      };
    case 'circle':
      return {
        type: 'circle',
        cx: finiteSvgNumber(value.cx),
        cy: finiteSvgNumber(value.cy),
        r: finiteSvgNumber(value.r, 0, 0),
        strokeDasharray: sanitizeStrokeDasharray(value.strokeDasharray),
        ...shared,
      };
    case 'line': {
      const strokeLinecap = ['round', 'square', 'butt'].includes(String(value.strokeLinecap))
        ? (value.strokeLinecap as 'round' | 'square' | 'butt')
        : undefined;
      return {
        type: 'line',
        x1: finiteSvgNumber(value.x1),
        y1: finiteSvgNumber(value.y1),
        x2: finiteSvgNumber(value.x2),
        y2: finiteSvgNumber(value.y2),
        stroke,
        strokeWidth,
        opacity,
        strokeDasharray: sanitizeStrokeDasharray(value.strokeDasharray),
        strokeLinecap,
        transform,
      };
    }
    case 'polygon': {
      const points = sanitizeSvgPoints(value.points);
      return points ? { type: 'polygon', points, ...shared } : null;
    }
    default:
      return null;
  }
}

function iconInputToPrimitives(input: IconInput): VectorPrimitive[] {
  if (typeof input === 'string') {
    const d = sanitizeSvgPathData(input);
    if (!d) return [];
    return [
      {
        type: 'path',
        d,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
      },
    ];
  }

  const out: VectorPrimitive[] = [];
  for (const el of input) {
    if (out.length >= MAX_PRIMITIVES) break;
    const attrs = el[1];
    const cubics = iconToCubics([el]);
    const rawD = cubicsToPathD(cubics);
    const d = sanitizeSvgPathData(rawD);
    if (!d) continue;
    const fill = typeof attrs.fill === 'string' ? sanitizeSvgPaint(attrs.fill) : undefined;
    const stroke = typeof attrs.stroke === 'string' ? sanitizeSvgPaint(attrs.stroke) : undefined;
    const strokeWidth = optionalNumber(attrs['stroke-width'], 0, 10_000);
    out.push({
      type: 'path',
      d,
      fill: fill ?? (stroke && stroke !== 'none' ? 'none' : 'currentColor'),
      stroke: stroke ?? 'none',
      strokeWidth: strokeWidth ?? (stroke && stroke !== 'none' ? 2 : 0),
      strokeLinecap: 'round',
    });
  }
  return out;
}

/**
 * Fallback parser backed by `morphicons/adapters` (`svgToIcon`) for Iconify fragments,
 * SVGs with `<ellipse>` / complex transforms, or bare SVG path `d` strings.
 * Output is normalized onto a 24×24 viewBox and re-sanitized through Pattern Creator's guards.
 */
function parseWithMorphAdapter(source: string): SvgParseResult | null {
  const trimmed = source.trim();
  if (!trimmed || trimmed.length > MAX_SOURCE_LENGTH) return null;

  try {
    let iconInput: IconInput;
    if (!trimmed.includes('<') && /^[mM]\s*[+-]?\d/u.test(trimmed)) {
      const safeD = sanitizeSvgPathData(trimmed);
      if (!safeD) return null;
      iconInput = safeD;
    } else {
      iconInput = svgToIcon(trimmed);
    }
    const primitives = iconInputToPrimitives(iconInput);
    if (primitives.length === 0) return null;
    return { primitives, width: 24, height: 24, viewBox: { width: 24, height: 24 } };
  } catch {
    return null;
  }
}

export function parseSvg(svgString: string): SvgParseResult {
  if (svgString.length === 0 || svgString.length > MAX_SOURCE_LENGTH) {
    throw new Error('SVG must be smaller than 1 MB.');
  }

  const hasDomParser = typeof DOMParser !== 'undefined';
  if (!hasDomParser) {
    const adapted = parseWithMorphAdapter(svgString);
    if (adapted) return adapted;
    throw new Error('SVG markup is invalid.');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const hasParseError = Boolean(doc.querySelector('parsererror'));
  const svg =
    !hasParseError && doc.documentElement.tagName.toLowerCase() === 'svg'
      ? doc.documentElement
      : !hasParseError
        ? doc.querySelector('svg')
        : null;
  if (!svg) {
    const adapted = parseWithMorphAdapter(svgString);
    if (adapted) return adapted;
    throw new Error(hasParseError ? 'SVG markup is invalid.' : 'No SVG element found.');
  }

  const viewBox = svg.getAttribute('viewBox');
  let width = 256;
  let height = 256;
  if (viewBox) {
    const parts = viewBox
      .trim()
      .split(/[\s,]+/u)
      .map(Number);
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3])) {
      width = finiteSvgNumber(parts[2], 256, 1, 10_000);
      height = finiteSvgNumber(parts[3], 256, 1, 10_000);
    }
  } else {
    width = finiteSvgNumber(svg.getAttribute('width'), 256, 1, 10_000);
    height = finiteSvgNumber(svg.getAttribute('height'), 256, 1, 10_000);
  }

  const primitives: VectorPrimitive[] = [];
  const activeReferences = new Set<string>();

  function walk(node: Element, parentTransform?: string, depth = 0): void {
    if (depth > MAX_DEPTH || primitives.length >= MAX_PRIMITIVES) return;
    const tag = node.tagName.toLowerCase();
    const ownTransform = sanitizeSvgTransform(node.getAttribute('transform'));
    const cumulativeTransform = joinTransforms(ownTransform, parentTransform);

    if (tag === 'use') {
      const href = node.getAttribute('href') ?? node.getAttribute('xlink:href');
      if (!href?.startsWith('#') || activeReferences.has(href)) return;
      const reference = doc.getElementById(href.slice(1));
      if (!reference) return;
      const x = readNumber(node, 'x');
      const y = readNumber(node, 'y');
      const useTransform = joinTransforms(`translate(${x}, ${y})`, cumulativeTransform);
      activeReferences.add(href);
      walk(reference, useTransform, depth + 1);
      activeReferences.delete(href);
      return;
    }

    if (LEAF_TAGS.has(tag)) {
      const fill = readPaint(node, 'fill');
      const stroke = readPaint(node, 'stroke');
      const strokeWidth = readOptionalNumber(node, 'stroke-width', 0, 10_000);
      const opacity = readOptionalNumber(node, 'opacity', 0, 1);
      const strokeLinecapValue = node.getAttribute('stroke-linecap');
      const strokeLinecap = ['round', 'square', 'butt'].includes(strokeLinecapValue ?? '')
        ? (strokeLinecapValue as 'round' | 'square' | 'butt')
        : undefined;
      const strokeDasharray = sanitizeStrokeDasharray(node.getAttribute('stroke-dasharray'));
      let primitive: VectorPrimitive | null = null;

      if (tag === 'path') {
        const d = sanitizeSvgPathData(node.getAttribute('d'));
        if (d) {
          primitive = {
            type: 'path',
            d,
            fill,
            stroke,
            strokeWidth,
            opacity,
            strokeLinecap,
            transform: cumulativeTransform,
          };
        }
      } else if (tag === 'rect') {
        primitive = {
          type: 'rect',
          x: readNumber(node, 'x'),
          y: readNumber(node, 'y'),
          width: readNumber(node, 'width', 0, 0),
          height: readNumber(node, 'height', 0, 0),
          rx: readOptionalNumber(node, 'rx', 0),
          fill,
          stroke,
          strokeWidth,
          opacity,
          transform: cumulativeTransform,
        };
      } else if (tag === 'circle') {
        primitive = {
          type: 'circle',
          cx: readNumber(node, 'cx'),
          cy: readNumber(node, 'cy'),
          r: readNumber(node, 'r', 0, 0),
          fill,
          stroke,
          strokeWidth,
          opacity,
          strokeDasharray,
          transform: cumulativeTransform,
        };
      } else if (tag === 'line') {
        primitive = {
          type: 'line',
          x1: readNumber(node, 'x1'),
          y1: readNumber(node, 'y1'),
          x2: readNumber(node, 'x2'),
          y2: readNumber(node, 'y2'),
          stroke,
          strokeWidth,
          opacity,
          strokeDasharray,
          strokeLinecap,
          transform: cumulativeTransform,
        };
      } else {
        const points = sanitizeSvgPoints(node.getAttribute('points'));
        if (points) {
          primitive = {
            type: 'polygon',
            points,
            fill: tag === 'polyline' ? 'none' : fill,
            stroke,
            strokeWidth,
            opacity,
            transform: cumulativeTransform,
          };
        }
      }
      if (primitive) primitives.push(primitive);
      return;
    }

    if (!CONTAINER_TAGS.has(tag)) return;
    for (const child of node.children) walk(child, cumulativeTransform, depth + 1);
  }

  for (const child of svg.children) walk(child);
  if (primitives.length === 0) {
    const adapted = parseWithMorphAdapter(svgString);
    if (adapted) return adapted;
    throw new Error('SVG contains no supported vector shapes.');
  }
  return { primitives, width, height, viewBox: { width, height } };
}

export type ImportedIcon = {
  id: string;
  name: string;
  primitives: VectorPrimitive[];
  viewBox: { width: number; height: number };
  createdAt: number;
  categories?: string[];
};

const STORAGE_KEY = 'pattern-creator-imported-icons:v1';

export function normalizeImportedIcon(value: unknown): ImportedIcon | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    !Array.isArray(value.primitives)
  ) {
    return null;
  }
  const primitives = value.primitives
    .slice(0, MAX_PRIMITIVES)
    .map(sanitizePrimitive)
    .filter((item): item is VectorPrimitive => item !== null);
  if (primitives.length === 0) return null;
  const viewBox = isRecord(value.viewBox) ? value.viewBox : {};
  return {
    id: value.id.replaceAll(/[^a-z0-9:_-]/giu, '-').slice(0, 128),
    name: value.name.trim().slice(0, 160) || 'Imported icon',
    primitives,
    viewBox: {
      width: finiteSvgNumber(viewBox.width, 256, 1, 10_000),
      height: finiteSvgNumber(viewBox.height, 256, 1, 10_000),
    },
    createdAt: finiteSvgNumber(value.createdAt, Date.now(), 0, Number.MAX_SAFE_INTEGER),
    categories: Array.isArray(value.categories)
      ? value.categories.filter((category): category is string => typeof category === 'string').slice(0, 32)
      : undefined,
  };
}

export function saveImportedIcon(icon: ImportedIcon): boolean {
  const normalized = normalizeImportedIcon(icon);
  if (!normalized) return false;
  const result = safeStorageSet(STORAGE_KEY, JSON.stringify([...getImportedIcons(), normalized].slice(-500)));
  reportPersistFailure(result);
  return result.ok;
}

export function getImportedIcons(): ImportedIcon[] {
  try {
    const data = safeStorageGet(STORAGE_KEY);
    const parsed: unknown = data ? JSON.parse(data) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeImportedIcon).filter((icon): icon is ImportedIcon => icon !== null);
  } catch {
    return [];
  }
}

export function deleteImportedIcon(id: string): boolean {
  const result = safeStorageSet(STORAGE_KEY, JSON.stringify(getImportedIcons().filter((icon) => icon.id !== id)));
  reportPersistFailure(result);
  return result.ok;
}
