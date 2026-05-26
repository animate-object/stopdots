import { createCells, inBounds, setWall } from './grid';
import type {
  Cell, DotColor, GameState, LevelData, Target, TargetEntry, TargetId, WallEntry,
} from './types';

const DOT_COLORS: DotColor[] = ['red', 'blue', 'green', 'yellow'];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function parseTargetId(id: TargetId): { color: DotColor; number: 1|2|3|4 } {
  const [color, num] = id.split('-') as [DotColor, string];
  return { color, number: parseInt(num) as 1|2|3|4 };
}

export function loadLevel(json: unknown): LevelData {
  if (typeof json !== 'object' || json === null) throw new Error('Level must be an object');
  const d = json as Record<string, unknown>;
  if (typeof d.cols !== 'number' || typeof d.rows !== 'number') throw new Error('Level missing cols/rows');
  if (!Array.isArray(d.walls)) throw new Error('Level missing walls array');
  if (!Array.isArray(d.targets)) throw new Error('Level missing targets array');
  return json as LevelData;
}

export function levelToGameState(level: LevelData): GameState {
  const { cols, rows } = level;
  const cells: Cell[][] = createCells(cols, rows);

  for (const w of level.walls as WallEntry[]) {
    setWall(cells, cols, rows, w.x, w.y, w.face, true);
  }

  const targets: Target[] = (level.targets as TargetEntry[]).map(t => ({
    id: t.id,
    ...parseTargetId(t.id),
    pos: { x: t.x, y: t.y },
  }));

  const targetOrder = shuffle(targets.map((_, i) => i));

  const occupiedByTarget = new Set(targets.map(t => `${t.pos.x},${t.pos.y}`));
  const dotPositions: Array<{ x: number; y: number }> = [];
  const allCells: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!occupiedByTarget.has(`${x},${y}`)) allCells.push({ x, y });
    }
  }
  const shuffledCells = shuffle(allCells);
  for (const cell of shuffledCells) {
    if (dotPositions.length === 4) break;
    dotPositions.push(cell);
  }

  const dots = DOT_COLORS.map((color, i) => ({ color, pos: dotPositions[i] }));
  const roundStartDots = dots.map(d => ({ ...d, pos: { ...d.pos } }));

  return {
    cols, rows, cells, targets, dots, targetOrder,
    roundStartDots,
    roundSolveDots: null,
    phase: 'bidding',
    round: 0,
    movesThisRound: 0,
    bestMovesThisRound: Infinity,
    totalMoves: 0,
    totalScore: 0,
    bid: null,
    retryCount: 0,
    bidStartTime: Date.now(),
    bidTimePenalty: 0,
    selection: null,
    mode: 'play',
  };
}

export function exportLevel(state: GameState): LevelData {
  const walls: WallEntry[] = [];
  const { cells, cols, rows } = state;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = cells[y][x];
      if (cell.walls.north) walls.push({ x, y, face: 'north' });
      if (cell.walls.west)  walls.push({ x, y, face: 'west'  });
    }
  }
  // Last row south walls, last col east walls
  for (let x = 0; x < cols; x++) {
    if (cells[rows - 1][x].walls.south) walls.push({ x, y: rows - 1, face: 'south' });
  }
  for (let y = 0; y < rows; y++) {
    if (cells[y][cols - 1].walls.east) walls.push({ x: cols - 1, y, face: 'east' });
  }

  const targets: TargetEntry[] = state.targets.map(t => ({
    id: t.id, x: t.pos.x, y: t.pos.y,
  }));

  return { cols, rows, walls, targets };
}

export function randomizeDots(state: GameState): GameState {
  const occupiedByTarget = new Set(state.targets.map(t => `${t.pos.x},${t.pos.y}`));
  const allCells: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      if (!occupiedByTarget.has(`${x},${y}`)) allCells.push({ x, y });
    }
  }
  const shuffled = shuffle(allCells);
  const dots = DOT_COLORS.map((color, i) => ({ color, pos: shuffled[i] }));
  return { ...state, dots };
}

export function inBoundsCheck(state: GameState, x: number, y: number): boolean {
  return inBounds(state.cols, state.rows, x, y);
}
