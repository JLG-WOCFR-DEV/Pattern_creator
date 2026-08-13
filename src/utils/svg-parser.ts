import type { VectorPrimitive } from '../generator/types.js';
export type { VectorPrimitive };

interface SvgParseResult {
  primitives: VectorPrimitive[];
  width: number;
  height: number;
  viewBox: { width: number; height: number };
}

const LEAF_TAGS = new Set(['path', 'rect', 'circle', 'line', 'polygon', 'polyline']);
const SKIP_TAGS = new Set(['defs', 'clipPath', 'mask', 'style', 'script', 'title', 'desc']);

function collectTransforms(element: Element): string {
  return element.getAttribute('transform')?.trim() ?? '';
}

export function parseSvg(svgString: string): SvgParseResult {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'text/xml');
  const svg = doc.querySelector('svg');

  if (!svg) {
    throw new Error('No SVG element found');
  }

  const viewBox = svg.getAttribute('viewBox');
  let width = 256;
  let height = 256;

  if (viewBox) {
    const parts = viewBox.split(/\s+/u).map(Number);
    if (parts.length === 4 && !isNaN(parts[2]!) && !isNaN(parts[3]!)) {
      width = parts[2]!;
      height = parts[3]!;
    }
  } else {
    const w = svg.getAttribute('width');
    const h = svg.getAttribute('height');
    if (w && !isNaN(parseFloat(w))) width = parseFloat(w);
    if (h && !isNaN(parseFloat(h))) height = parseFloat(h);
  }

  const primitives: VectorPrimitive[] = [];

  function resolveIdRef(ref: string): Element | null {
    const id = ref
      .replace(/^url\(#/u, '')
      .replace(/^#/u, '')
      .replace(/\)$/u, '');
    return doc.querySelector(`#${CSS.escape(id)}`);
  }

  function walk(node: Element, parentTransform: string): void {
    const tag = node.tagName.toLowerCase();

    if (SKIP_TAGS.has(tag)) return;

    const ownTransform = collectTransforms(node);
    const cumulativeTransform =
      parentTransform && ownTransform ? ownTransform + ' ' + parentTransform : parentTransform || ownTransform;

    if (tag === 'use') {
      const href = node.getAttribute('href') || node.getAttribute('xlink:href');
      const x = node.getAttribute('x');
      const y = node.getAttribute('y');
      if (href) {
        const ref = resolveIdRef(href);
        if (ref) {
          let useTransform = cumulativeTransform;
          if (x || y) {
            const tx = parseFloat(x ?? '0');
            const ty = parseFloat(y ?? '0');
            const translateStr = `translate(${tx}, ${ty})`;
            useTransform = translateStr + (useTransform ? ' ' + useTransform : '');
          }
          walk(ref, useTransform);
        }
      }
      return;
    }

    if (LEAF_TAGS.has(tag)) {
      const fill = node.getAttribute('fill') ?? undefined;
      const stroke = node.getAttribute('stroke') ?? undefined;
      const strokeWidth = node.getAttribute('stroke-width')
        ? parseFloat(node.getAttribute('stroke-width')!)
        : undefined;
      const opacity = node.getAttribute('opacity') ? parseFloat(node.getAttribute('opacity')!) : undefined;
      const className = node.getAttribute('class') ?? undefined;
      const strokeLinecap =
        (node.getAttribute('stroke-linecap') as 'round' | 'square' | 'butt' | undefined) ?? undefined;
      const strokeDasharray = node.getAttribute('stroke-dasharray') ?? undefined;

      switch (tag) {
        case 'path': {
          const d = node.getAttribute('d');
          if (d) {
            primitives.push({
              type: 'path',
              d,
              fill,
              stroke,
              strokeWidth,
              opacity,
              strokeLinecap,
              className,
              transform: cumulativeTransform || undefined,
            } as VectorPrimitive);
          }
          break;
        }
        case 'rect': {
          const x = parseFloat(node.getAttribute('x') ?? '0');
          const y = parseFloat(node.getAttribute('y') ?? '0');
          const w = parseFloat(node.getAttribute('width') ?? '0');
          const h = parseFloat(node.getAttribute('height') ?? '0');
          const rx = node.getAttribute('rx') ? parseFloat(node.getAttribute('rx')!) : undefined;
          primitives.push({
            type: 'rect',
            x,
            y,
            width: w,
            height: h,
            fill,
            stroke,
            strokeWidth,
            opacity,
            rx,
            className,
            transform: cumulativeTransform || undefined,
          } as VectorPrimitive);
          break;
        }
        case 'circle': {
          const cx = parseFloat(node.getAttribute('cx') ?? '0');
          const cy = parseFloat(node.getAttribute('cy') ?? '0');
          const r = parseFloat(node.getAttribute('r') ?? '0');
          primitives.push({
            type: 'circle',
            cx,
            cy,
            r,
            fill,
            stroke,
            strokeWidth,
            opacity,
            strokeDasharray,
            className,
            transform: cumulativeTransform || undefined,
          } as VectorPrimitive);
          break;
        }
        case 'line': {
          const x1 = parseFloat(node.getAttribute('x1') ?? '0');
          const y1 = parseFloat(node.getAttribute('y1') ?? '0');
          const x2 = parseFloat(node.getAttribute('x2') ?? '0');
          const y2 = parseFloat(node.getAttribute('y2') ?? '0');
          primitives.push({
            type: 'line',
            x1,
            y1,
            x2,
            y2,
            stroke,
            strokeWidth,
            opacity,
            strokeDasharray,
            strokeLinecap,
            transform: cumulativeTransform || undefined,
          } as VectorPrimitive);
          break;
        }
        case 'polygon':
        case 'polyline': {
          const points = node.getAttribute('points');
          if (points) {
            primitives.push({
              type: 'polygon',
              points,
              fill: tag === 'polyline' ? 'none' : fill,
              stroke,
              strokeWidth,
              opacity,
              transform: cumulativeTransform || undefined,
            } as VectorPrimitive);
          }
          break;
        }
      }
      return;
    }

    for (let i = 0; i < node.children.length; i++) {
      walk(node.children[i]!, cumulativeTransform);
    }
  }

  for (let i = 0; i < svg.children.length; i++) {
    walk(svg.children[i]!, '');
  }

  return {
    primitives,
    width,
    height,
    viewBox: { width, height },
  };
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

export function saveImportedIcon(icon: ImportedIcon): void {
  const icons = getImportedIcons();
  icons.push(icon);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(icons));
}

export function getImportedIcons(): ImportedIcon[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function deleteImportedIcon(id: string): void {
  const icons = getImportedIcons().filter((i) => i.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(icons));
}
