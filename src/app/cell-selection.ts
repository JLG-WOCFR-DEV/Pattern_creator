import type { SceneSpec } from '../generator/types.js';
import { computeCellRects, getBlockRect } from '../generator/grid.js';

export function bindCellSelection(
  root: SVGSVGElement,
  scene: SceneSpec,
  selectedId: string | undefined,
  onSelect: (id: string) => void,
  repeats: number,
  tileWidth: number,
  tileHeight: number,
): () => void {
  const previousRole = root.getAttribute('role');
  root.setAttribute('role', 'group');
  const blocks = scene.blocks
    .filter((block) => block.patternId !== 'cell-background')
    .toSorted((a, b) => a.row - b.row || a.col - b.col);
  const groups = [...root.querySelectorAll<SVGGElement>('g[data-block-id]')].filter((group) =>
    blocks.some((block) => block.id === group.dataset.blockId),
  );
  const rects = computeCellRects(scene.grid);
  const firstId = selectedId ?? blocks[0]?.id;
  const focusable = new Set<string>();
  for (const group of groups) {
    const block = blocks.find((item) => item.id === group.dataset.blockId)!;
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', block.id === firstId && !focusable.has(block.id) ? '0' : '-1');
    focusable.add(block.id);
    group.setAttribute('aria-label', `Cell row ${block.row + 1}, column ${block.col + 1}`);
    group.setAttribute('aria-pressed', String(block.id === selectedId));
    group.style.cursor = 'pointer';
  }
  const selected = blocks.find((block) => block.id === selectedId);
  const outline = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  outline.dataset.cellSelection = 'true';
  outline.setAttribute('pointer-events', 'none');
  if (selected) {
    const rect = getBlockRect(rects, selected.col, selected.row, selected.colSpan, selected.rowSpan, scene.grid);
    for (let row = 0; row < repeats; row++)
      for (let col = 0; col < repeats; col++) {
        for (const [color, width] of [
          ['white', '5'],
          ['black', '2'],
        ]) {
          const mark = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          for (const [key, value] of Object.entries({
            x: rect.x + col * tileWidth,
            y: rect.y + row * tileHeight,
            width: rect.width,
            height: rect.height,
            fill: 'none',
            stroke: color!,
            'stroke-width': width!,
            'vector-effect': 'non-scaling-stroke',
          }))
            mark.setAttribute(key, String(value));
          outline.append(mark);
        }
      }
  }
  root.append(outline);
  const click = (event: MouseEvent) => {
    const matrix = root.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const x = point.x % tileWidth;
    const y = point.y % tileHeight;
    const block = blocks.find((item) => {
      const rect = getBlockRect(rects, item.col, item.row, item.colSpan, item.rowSpan, scene.grid);
      return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
    });
    if (block) onSelect(block.id);
  };
  const keydown = (event: KeyboardEvent) => {
    const current = event.target instanceof Element ? event.target.closest<SVGGElement>('[data-block-id]') : null;
    const index = blocks.findIndex((block) => block.id === current?.dataset.blockId);
    if (index < 0) return;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? blocks.length - 1
          : ['ArrowRight', 'ArrowDown'].includes(event.key)
            ? (index + 1) % blocks.length
            : ['ArrowLeft', 'ArrowUp'].includes(event.key)
              ? (index - 1 + blocks.length) % blocks.length
              : ['Enter', ' '].includes(event.key)
                ? index
                : -1;
    if (next < 0) return;
    event.preventDefault();
    const block = blocks[next]!;
    onSelect(block.id);
    groups.find((group) => group.dataset.blockId === block.id)?.focus();
  };
  root.addEventListener('click', click);
  root.addEventListener('keydown', keydown);
  return () => {
    if (previousRole) root.setAttribute('role', previousRole);
    else root.removeAttribute('role');
    root.removeEventListener('click', click);
    root.removeEventListener('keydown', keydown);
    outline.remove();
    for (const group of groups) {
      for (const attribute of ['role', 'tabindex', 'aria-label', 'aria-pressed']) group.removeAttribute(attribute);
      group.style.cursor = '';
    }
  };
}
