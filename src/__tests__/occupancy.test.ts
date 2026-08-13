import { describe, it, expect } from 'vitest';
import {
  createOccupancy,
  canPlaceBlock,
  reserveBlock,
  findFreePositions,
  occupancyRatio,
} from '../generator/occupancy.js';

describe('createOccupancy', () => {
  it('creates empty grid', () => {
    const grid = createOccupancy(3, 4);
    expect(grid.length).toBe(3);
    expect(grid[0]!.length).toBe(4);
    for (const row of grid) {
      for (const cell of row) {
        expect(cell.occupied).toBe(false);
      }
    }
  });
});

describe('canPlaceBlock', () => {
  it('allows placement on empty grid', () => {
    const grid = createOccupancy(4, 4);
    expect(canPlaceBlock(grid, 0, 0, 2, 2, 4, 4)).toBe(true);
  });

  it('rejects out-of-bounds placement', () => {
    const grid = createOccupancy(4, 4);
    expect(canPlaceBlock(grid, 3, 0, 2, 1, 4, 4)).toBe(false);
    expect(canPlaceBlock(grid, 0, 3, 1, 2, 4, 4)).toBe(false);
    expect(canPlaceBlock(grid, -1, 0, 1, 1, 4, 4)).toBe(false);
  });

  it('rejects overlapping placement', () => {
    const grid = createOccupancy(4, 4);
    reserveBlock(grid, 'block-1', 0, 0, 2, 2);
    expect(canPlaceBlock(grid, 1, 1, 2, 2, 4, 4)).toBe(false);
    expect(canPlaceBlock(grid, 2, 2, 2, 2, 4, 4)).toBe(true);
  });
});

describe('reserveBlock', () => {
  it('marks cells as occupied', () => {
    const grid = createOccupancy(3, 3);
    reserveBlock(grid, 'block-1', 0, 0, 2, 2);
    expect(grid[0]![0]!.occupied).toBe(true);
    expect(grid[0]![1]!.occupied).toBe(true);
    expect(grid[1]![0]!.occupied).toBe(true);
    expect(grid[1]![1]!.occupied).toBe(true);
    expect(grid[2]![2]!.occupied).toBe(false);
  });

  it('sets reservedBy', () => {
    const grid = createOccupancy(2, 2);
    reserveBlock(grid, 'my-block', 0, 0, 1, 1);
    expect(grid[0]![0]!.reservedBy).toBe('my-block');
  });
});

describe('findFreePositions', () => {
  it('returns all positions on empty grid', () => {
    const grid = createOccupancy(3, 3);
    const positions = findFreePositions(grid, 1, 1, 3, 3);
    expect(positions.length).toBe(9);
  });

  it('excludes occupied positions', () => {
    const grid = createOccupancy(3, 3);
    reserveBlock(grid, 'block-1', 1, 1, 1, 1);
    const positions = findFreePositions(grid, 1, 1, 3, 3);
    expect(positions.length).toBe(8);
  });
});

describe('occupancyRatio', () => {
  it('returns 0 for empty grid', () => {
    const grid = createOccupancy(4, 4);
    expect(occupancyRatio(grid)).toBe(0);
  });

  it('returns correct ratio', () => {
    const grid = createOccupancy(4, 4);
    reserveBlock(grid, 'block-1', 0, 0, 2, 2);
    expect(occupancyRatio(grid)).toBe(0.25);
  });

  it('returns 1 for full grid', () => {
    const grid = createOccupancy(2, 2);
    reserveBlock(grid, 'block-1', 0, 0, 2, 2);
    expect(occupancyRatio(grid)).toBe(1);
  });
});
