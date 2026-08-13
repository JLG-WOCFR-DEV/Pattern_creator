import { describe, it, expect } from 'vitest';
import { computeCellRects, getBlockRect, getCanvasSize } from '../generator/grid.js';
import type { GridSpec } from '../generator/types.js';

describe('computeCellRects', () => {
  it('creates correct number of cells', () => {
    const grid: GridSpec = {
      cols: 4,
      rows: 3,
      cellSize: 80,
      showGrid: false,
      gridColor: '#fff',
      gridOpacity: 0.1,
      uniformGrid: true,
    };
    const rects = computeCellRects(grid);
    expect(rects.length).toBe(3);
    expect(rects[0]!.length).toBe(4);
  });

  it('positions cells correctly', () => {
    const grid: GridSpec = {
      cols: 3,
      rows: 2,
      cellSize: 100,
      showGrid: false,
      gridColor: '#fff',
      gridOpacity: 0.1,
      uniformGrid: true,
    };
    const rects = computeCellRects(grid);
    expect(rects[0]![0]).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    expect(rects[0]![1]).toEqual({ x: 100, y: 0, width: 100, height: 100 });
    expect(rects[1]![2]).toEqual({ x: 200, y: 100, width: 100, height: 100 });
  });

  it('handles non-uniform column widths', () => {
    const grid: GridSpec = {
      cols: 3,
      rows: 1,
      cellSize: 100,
      showGrid: false,
      gridColor: '#fff',
      gridOpacity: 0.1,
      uniformGrid: false,
      columnWidths: [50, 100, 150],
    };
    const rects = computeCellRects(grid);
    expect(rects[0]![0]).toEqual({ x: 0, y: 0, width: 50, height: 100 });
    expect(rects[0]![1]).toEqual({ x: 50, y: 0, width: 100, height: 100 });
    expect(rects[0]![2]).toEqual({ x: 150, y: 0, width: 150, height: 100 });
  });

  it('handles non-uniform row heights', () => {
    const grid: GridSpec = {
      cols: 2,
      rows: 3,
      cellSize: 100,
      showGrid: false,
      gridColor: '#fff',
      gridOpacity: 0.1,
      uniformGrid: false,
      rowHeights: [30, 60, 90],
    };
    const rects = computeCellRects(grid);
    expect(rects[0]![0]).toEqual({ x: 0, y: 0, width: 100, height: 30 });
    expect(rects[1]![0]).toEqual({ x: 0, y: 30, width: 100, height: 60 });
    expect(rects[2]![0]).toEqual({ x: 0, y: 90, width: 100, height: 90 });
  });
});

describe('getBlockRect', () => {
  it('returns single cell rect for 1x1 span', () => {
    const grid: GridSpec = {
      cols: 4,
      rows: 4,
      cellSize: 50,
      showGrid: false,
      gridColor: '#fff',
      gridOpacity: 0.1,
      uniformGrid: true,
    };
    const rects = computeCellRects(grid);
    const block = getBlockRect(rects, 1, 1, 1, 1, grid);
    expect(block).toEqual({ x: 50, y: 50, width: 50, height: 50 });
  });

  it('returns merged rect for 2x2 span', () => {
    const grid: GridSpec = {
      cols: 4,
      rows: 4,
      cellSize: 50,
      showGrid: false,
      gridColor: '#fff',
      gridOpacity: 0.1,
      uniformGrid: true,
    };
    const rects = computeCellRects(grid);
    const block = getBlockRect(rects, 1, 1, 2, 2, grid);
    expect(block).toEqual({ x: 50, y: 50, width: 100, height: 100 });
  });
});

describe('getCanvasSize', () => {
  it('computes size from grid dimensions', () => {
    const grid: GridSpec = {
      cols: 16,
      rows: 9,
      cellSize: 80,
      showGrid: false,
      gridColor: '#fff',
      gridOpacity: 0.1,
      uniformGrid: true,
    };
    expect(getCanvasSize(grid)).toEqual({ width: 1280, height: 720 });
  });

  it('computes size from non-uniform columns', () => {
    const grid: GridSpec = {
      cols: 3,
      rows: 1,
      cellSize: 100,
      showGrid: false,
      gridColor: '#fff',
      gridOpacity: 0.1,
      uniformGrid: false,
      columnWidths: [50, 100, 150],
    };
    expect(getCanvasSize(grid)).toEqual({ width: 300, height: 100 });
  });

  it('computes size from non-uniform rows', () => {
    const grid: GridSpec = {
      cols: 1,
      rows: 3,
      cellSize: 100,
      showGrid: false,
      gridColor: '#fff',
      gridOpacity: 0.1,
      uniformGrid: false,
      rowHeights: [30, 60, 90],
    };
    expect(getCanvasSize(grid)).toEqual({ width: 100, height: 180 });
  });
});
