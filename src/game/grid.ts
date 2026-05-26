import type { Cell, Direction } from './types';

const MIRROR: Record<Direction, Direction> = {
  north: 'south',
  south: 'north',
  east:  'west',
  west:  'east',
};

const NEIGHBOR_DELTA: Record<Direction, { dx: number; dy: number }> = {
  north: { dx:  0, dy: -1 },
  south: { dx:  0, dy:  1 },
  east:  { dx:  1, dy:  0 },
  west:  { dx: -1, dy:  0 },
};

export function createCells(cols: number, rows: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, (): Cell => ({
      walls: { north: false, south: false, east: false, west: false },
    }))
  );
}

export function inBounds(cols: number, rows: number, x: number, y: number): boolean {
  return x >= 0 && x < cols && y >= 0 && y < rows;
}

export function setWall(
  cells: Cell[][],
  cols: number,
  rows: number,
  x: number,
  y: number,
  face: Direction,
  on: boolean
): void {
  if (!inBounds(cols, rows, x, y)) return;
  cells[y][x].walls[face] = on;

  const { dx, dy } = NEIGHBOR_DELTA[face];
  const nx = x + dx;
  const ny = y + dy;
  if (inBounds(cols, rows, nx, ny)) {
    cells[ny][nx].walls[MIRROR[face]] = on;
  }
}

export function toggleWall(
  cells: Cell[][],
  cols: number,
  rows: number,
  x: number,
  y: number,
  face: Direction
): void {
  if (!inBounds(cols, rows, x, y)) return;
  setWall(cells, cols, rows, x, y, face, !cells[y][x].walls[face]);
}
