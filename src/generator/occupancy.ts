import type { OccupancyCell } from './types.js';

export function createOccupancy(rows: number, cols: number): OccupancyCell[][] {
  const matrix: OccupancyCell[][] = [];
  for (let r = 0; r < rows; r++) {
    matrix[r] = [];
    for (let c = 0; c < cols; c++) {
      matrix[r]![c] = { occupied: false };
    }
  }
  return matrix;
}

export function canPlaceBlock(
  occupancy: OccupancyCell[][],
  col: number,
  row: number,
  colSpan: number,
  rowSpan: number,
  rows: number,
  cols: number,
): boolean {
  if (col < 0 || row < 0) return false;
  if (col + colSpan > cols || row + rowSpan > rows) return false;

  for (let r = row; r < row + rowSpan; r++) {
    for (let c = col; c < col + colSpan; c++) {
      if (occupancy[r]![c]!.occupied) return false;
    }
  }
  return true;
}

export function reserveBlock(
  occupancy: OccupancyCell[][],
  blockId: string,
  col: number,
  row: number,
  colSpan: number,
  rowSpan: number,
): void {
  for (let r = row; r < row + rowSpan; r++) {
    for (let c = col; c < col + colSpan; c++) {
      occupancy[r]![c] = { occupied: true, reservedBy: blockId };
    }
  }
}

export function findFreePositions(
  occupancy: OccupancyCell[][],
  colSpan: number,
  rowSpan: number,
  rows: number,
  cols: number,
): Array<{ col: number; row: number }> {
  const positions: Array<{ col: number; row: number }> = [];
  for (let r = 0; r <= rows - rowSpan; r++) {
    for (let c = 0; c <= cols - colSpan; c++) {
      if (canPlaceBlock(occupancy, c, r, colSpan, rowSpan, rows, cols)) {
        positions.push({ col: c, row: r });
      }
    }
  }
  return positions;
}

export function occupancyRatio(occupancy: OccupancyCell[][]): number {
  let occupied = 0;
  let total = 0;
  for (const row of occupancy) {
    for (const cell of row) {
      total++;
      if (cell.occupied) occupied++;
    }
  }
  return total === 0 ? 0 : occupied / total;
}
