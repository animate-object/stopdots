import { inBounds } from './grid';
import type { Cell, Direction, Dot, DotColor, Ray, Vec2 } from './types';

const DELTA: Record<Direction, Vec2> = {
  north: { x:  0, y: -1 },
  south: { x:  0, y:  1 },
  east:  { x:  1, y:  0 },
  west:  { x: -1, y:  0 },
};

export function slideDir(
  cells: Cell[][],
  cols: number,
  rows: number,
  dots: Dot[],
  startPos: Vec2,
  dir: Direction
): Vec2 {
  const d = DELTA[dir];
  let cur = { ...startPos };

  while (true) {
    if (cells[cur.y][cur.x].walls[dir]) return cur;

    const next = { x: cur.x + d.x, y: cur.y + d.y };

    if (!inBounds(cols, rows, next.x, next.y)) return cur;

    if (dots.some(dot => dot.pos.x === next.x && dot.pos.y === next.y)) return cur;

    cur = next;
  }
}

export function computeRays(
  cells: Cell[][],
  cols: number,
  rows: number,
  dots: Dot[],
  dot: Dot
): Ray[] {
  const dirs: Direction[] = ['north', 'south', 'east', 'west'];
  const rays: Ray[] = [];

  for (const dir of dirs) {
    const endpoint = slideDir(cells, cols, rows, dots, dot.pos, dir);
    if (endpoint.x !== dot.pos.x || endpoint.y !== dot.pos.y) {
      rays.push({ direction: dir, endpoint });
    }
  }

  return rays;
}

export function applyMove(dots: Dot[], color: DotColor, newPos: Vec2): Dot[] {
  return dots.map(d => d.color === color ? { ...d, pos: { ...newPos } } : d);
}
