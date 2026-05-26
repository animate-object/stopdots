import type { AppMode, Direction, DotColor, GameState, Vec2 } from './types';

export const CELL_SIZE = 48;
const DOT_RADIUS = 18;
const RAY_ENDPOINT_RADIUS = 11;
const WALL_THRESHOLD = 10;

export function canvasPos(canvas: HTMLCanvasElement, e: MouseEvent): Vec2 {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width  / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top)  * scaleY,
  };
}

export function pixelToCell(px: number, py: number): Vec2 {
  return {
    x: Math.floor(px / CELL_SIZE),
    y: Math.floor(py / CELL_SIZE),
  };
}

export function pixelToWallFace(
  px: number,
  py: number
): { pos: Vec2; face: Direction } | null {
  const cx = Math.floor(px / CELL_SIZE);
  const cy = Math.floor(py / CELL_SIZE);
  const localX = px - cx * CELL_SIZE;
  const localY = py - cy * CELL_SIZE;

  const distNorth = localY;
  const distSouth = CELL_SIZE - localY;
  const distWest  = localX;
  const distEast  = CELL_SIZE - localX;

  const min = Math.min(distNorth, distSouth, distWest, distEast);
  if (min > WALL_THRESHOLD) return null;

  let face: Direction;
  if (min === distNorth)      face = 'north';
  else if (min === distSouth) face = 'south';
  else if (min === distWest)  face = 'west';
  else                        face = 'east';

  return { pos: { x: cx, y: cy }, face };
}

export type HitResult =
  | { kind: 'dot';  color: DotColor }
  | { kind: 'ray';  color: DotColor; endpoint: Vec2 }
  | { kind: 'wall'; pos: Vec2; face: Direction }
  | { kind: 'cell'; pos: Vec2 }
  | { kind: 'nothing' };

export function hitTest(
  state: GameState,
  px: number,
  py: number,
  mode: AppMode
): HitResult {
  if (mode === 'edit') {
    const wallFace = pixelToWallFace(px, py);
    if (wallFace) return { kind: 'wall', pos: wallFace.pos, face: wallFace.face };
    return { kind: 'cell', pos: pixelToCell(px, py) };
  }

  // Check dots (circle hit test)
  for (const dot of state.dots) {
    const cx = dot.pos.x * CELL_SIZE + CELL_SIZE / 2;
    const cy = dot.pos.y * CELL_SIZE + CELL_SIZE / 2;
    const dx = px - cx;
    const dy = py - cy;
    if (dx * dx + dy * dy <= DOT_RADIUS * DOT_RADIUS) {
      return { kind: 'dot', color: dot.color };
    }
  }

  // Check ray endpoints
  if (state.selection) {
    for (const ray of state.selection.rays) {
      const cx = ray.endpoint.x * CELL_SIZE + CELL_SIZE / 2;
      const cy = ray.endpoint.y * CELL_SIZE + CELL_SIZE / 2;
      const dx = px - cx;
      const dy = py - cy;
      if (dx * dx + dy * dy <= RAY_ENDPOINT_RADIUS * RAY_ENDPOINT_RADIUS) {
        return { kind: 'ray', color: state.selection.color, endpoint: ray.endpoint };
      }
    }
  }

  return { kind: 'nothing' };
}
