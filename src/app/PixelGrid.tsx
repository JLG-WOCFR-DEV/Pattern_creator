import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { PointerEvent, KeyboardEvent } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { ColorRole, GeneratorConfig, PaletteSpec } from '../generator/types.js';
import type { ConfigEditLifecycle } from './config-edit-transaction.js';
import { paintPixelCell, pixelLine, pixelOccupancy } from './pixel-authoring.js';
import { studioStyles } from '../styles/studio.stylex';

export type PixelTool = 'draw' | 'erase' | 'select' | 'pan';
type Point = { col: number; row: number };
type Props = {
  config: GeneratorConfig;
  palette: PaletteSpec;
  tool: PixelTool;
  colorRole: ColorRole;
  zoom: number;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onChange: (config: GeneratorConfig) => void;
  editLifecycle: ConfigEditLifecycle;
  nextId: (prefix: string) => string;
  onRefuse: (message: string) => void;
};

export function PixelGrid(props: Props) {
  const { config, palette, tool, zoom, selectedIds, editLifecycle } = props;
  const motion = config.pixelMotion;
  const state = motion.states.find((item) => item.id === motion.activeStateId) ?? motion.states[0]!;
  const occupancy = useMemo(() => pixelOccupancy(motion, state), [motion, state]);
  const gridRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const strokeRef = useRef<null | { id: number; last: Point; config: GeneratorConfig; groupId?: string }>(null);
  const panRef = useRef<null | { id: number; x: number; y: number; left: number; top: number }>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const cellSize = 44 * zoom;
  const pitch = cellSize + 2;

  const pointAt = (event: PointerEvent): Point | null => {
    const rect = gridRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const col = Math.floor((event.clientX - rect.left - 6) / pitch);
    const row = Math.floor((event.clientY - rect.top - 6) / pitch);
    return col >= 0 && row >= 0 && col < config.grid.cols && row < config.grid.rows ? { col, row } : null;
  };
  const paint = (point: Point) => {
    const stroke = strokeRef.current;
    if (!stroke || (tool !== 'draw' && tool !== 'erase')) return;
    let next = stroke.config.pixelMotion;
    for (const cell of pixelLine(stroke.last, point)) {
      const result = paintPixelCell(next, cell.col, cell.row, tool, props.colorRole, stroke.groupId, props.nextId);
      next = result.motion;
      stroke.groupId = result.groupId;
      if (result.refused) props.onRefuse(result.refused);
    }
    stroke.last = point;
    const previous = stroke.config.pixelMotion;
    stroke.config = { ...stroke.config, pixelMotion: next };
    if (next !== previous) props.onChange(stroke.config);
    if (tool === 'erase') props.onSelect(selectedIds.filter((id) => next.groups.some((group) => group.id === id)));
    else if (stroke.groupId) props.onSelect([stroke.groupId]);
  };
  const finish = (cancel = false) => {
    const pointer = strokeRef.current ?? panRef.current;
    if (strokeRef.current) {
      strokeRef.current = null;
      if (cancel) props.editLifecycle.cancel();
      else props.editLifecycle.complete();
    }
    panRef.current = null;
    if (pointer && viewportRef.current?.hasPointerCapture(pointer.id))
      viewportRef.current.releasePointerCapture(pointer.id);
  };
  const finishOnBlur = useEffectEvent(() => finish());
  useEffect(() => {
    const blur = () => finishOnBlur();
    window.addEventListener('blur', blur);
    return () => window.removeEventListener('blur', blur);
  }, []);
  useEffect(
    () => () => {
      if (strokeRef.current) editLifecycle.complete();
    },
    [editLifecycle, strokeRef],
  );

  const select = (point: Point) => {
    const occupied = occupancy.get(`${point.col},${point.row}`);
    if (!occupied) return;
    const id = occupied.group.id;
    props.onSelect(selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id]);
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || strokeRef.current || panRef.current) return;
    if (tool === 'pan') {
      const viewport = event.currentTarget;
      panRef.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        left: viewport.scrollLeft,
        top: viewport.scrollTop,
      };
    } else {
      const point = pointAt(event);
      if (!point) return;
      const index = point.row * config.grid.cols + point.col;
      setFocusIndex(index);
      gridRef.current?.querySelectorAll<HTMLButtonElement>('[role="gridcell"]')[index]?.focus({ preventScroll: true });
      if (tool === 'select') {
        select(point);
        return;
      }
      props.editLifecycle.begin();
      strokeRef.current = {
        id: event.pointerId,
        last: point,
        config,
        groupId: selectedIds.length === 1 ? selectedIds[0] : undefined,
      };
      paint(point);
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (pan?.id === event.pointerId) {
      event.currentTarget.scrollLeft = pan.left + pan.x - event.clientX;
      event.currentTarget.scrollTop = pan.top + pan.y - event.clientY;
    } else if (strokeRef.current?.id === event.pointerId) {
      const point = pointAt(event);
      if (point) paint(point);
    }
  };
  const end = (event: PointerEvent) => {
    if (strokeRef.current?.id === event.pointerId || panRef.current?.id === event.pointerId) finish();
  };
  const key = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === 'Escape' && strokeRef.current) {
      event.preventDefault();
      event.stopPropagation();
      finish(true);
      return;
    }
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (direction) {
      event.preventDefault();
      const col = Math.max(0, Math.min(config.grid.cols - 1, (index % config.grid.cols) + direction[0]!));
      const row = Math.max(0, Math.min(config.grid.rows - 1, Math.floor(index / config.grid.cols) + direction[1]!));
      const next = row * config.grid.cols + col;
      setFocusIndex(next);
      gridRef.current?.querySelectorAll<HTMLButtonElement>('[role="gridcell"]')[next]?.focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const point = { col: index % config.grid.cols, row: Math.floor(index / config.grid.cols) };
      if (tool === 'select') select(point);
      else if (tool !== 'pan') {
        props.editLifecycle.begin();
        strokeRef.current = {
          id: -1,
          last: point,
          config,
          groupId: selectedIds.length === 1 ? selectedIds[0] : undefined,
        };
        paint(point);
        finish();
      }
    }
  };
  return (
    <div
      ref={viewportRef}
      {...stylex.props(studioStyles.pixelViewport)}
      style={{ cursor: tool === 'pan' ? 'grab' : undefined }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && strokeRef.current) {
          event.preventDefault();
          event.stopPropagation();
          finish(true);
        }
      }}
    >
      <div
        ref={gridRef}
        role="grid"
        aria-label="Pixel composition grid"
        aria-rowcount={config.grid.rows}
        aria-colcount={config.grid.cols}
        {...stylex.props(studioStyles.pixelGrid)}
        style={{ gridTemplateColumns: `repeat(${config.grid.cols}, ${cellSize}px)`, gridAutoRows: `${cellSize}px` }}
      >
        {Array.from({ length: config.grid.rows * config.grid.cols }, (_, index) => {
          const col = index % config.grid.cols;
          const row = Math.floor(index / config.grid.cols);
          const occupied = occupancy.get(`${col},${row}`);
          const selected = occupied ? selectedIds.includes(occupied.group.id) : false;
          return (
            <button
              key={`${col},${row}`}
              type="button"
              role="gridcell"
              tabIndex={index === focusIndex ? 0 : -1}
              aria-label={`Row ${row + 1}, column ${col + 1}${occupied ? ', filled' : ', empty'}`}
              aria-selected={selected}
              {...stylex.props(
                studioStyles.pixelCell,
                occupied && studioStyles.pixelCellFilled,
                selected && studioStyles.pixelCellSelected,
              )}
              style={{ backgroundColor: occupied ? palette.colors[occupied.colorRole] : undefined }}
              onFocus={() => setFocusIndex(index)}
              onKeyDown={(event) => key(event, index)}
            />
          );
        })}
      </div>
    </div>
  );
}
