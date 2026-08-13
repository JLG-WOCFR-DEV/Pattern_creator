import type { CellRect, GridSpec } from './types.js';

export function computeCellRects(grid: GridSpec): CellRect[][] {
  const cells: CellRect[][] = [];

  for (let row = 0; row < grid.rows; row++) {
    cells[row] = [];
    let y = 0;
    for (let prevRow = 0; prevRow < row; prevRow++) {
      y += grid.rowHeights?.[prevRow] ?? grid.cellSize;
    }
    const rowH = grid.rowHeights?.[row] ?? grid.cellSize;
    for (let col = 0; col < grid.cols; col++) {
      let x = 0;
      for (let prevCol = 0; prevCol < col; prevCol++) {
        x += grid.columnWidths?.[prevCol] ?? grid.cellSize;
      }
      const colW = grid.columnWidths?.[col] ?? grid.cellSize;
      cells[row]![col] = { x, y, width: colW, height: rowH };
    }
  }

  return cells;
}

export function getBlockRect(
  cellRects: CellRect[][],
  col: number,
  row: number,
  colSpan: number,
  rowSpan: number,
  grid: GridSpec,
): CellRect {
  const first = cellRects[row]![col]!;
  const lastCol = Math.min(col + colSpan - 1, grid.cols - 1);
  const lastRow = Math.min(row + rowSpan - 1, grid.rows - 1);
  const last = cellRects[lastRow]![lastCol]!;

  return {
    x: first.x,
    y: first.y,
    width: last.x + last.width - first.x,
    height: last.y + last.height - first.y,
  };
}

export function getCanvasSize(grid: GridSpec): { width: number; height: number } {
  const width = grid.columnWidths ? grid.columnWidths.reduce((sum, w) => sum + w, 0) : grid.cols * grid.cellSize;
  const height = grid.rowHeights ? grid.rowHeights.reduce((sum, h) => sum + h, 0) : grid.rows * grid.cellSize;
  return { width, height };
}
