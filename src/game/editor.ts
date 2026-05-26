import { toggleWall } from './grid';
import { pixelToCell, pixelToWallFace } from './mouse';
import type { Direction, DotColor, GameState, Target, TargetId, Vec2 } from './types';

export type EditorState = {
  hoveredFace: { pos: Vec2; face: Direction } | null;
  draggingTarget: Target | null;
  dragDestCell: Vec2 | null;
  statusMessage: string | null;
  statusExpiry: number;
};

export function createEditorState(): EditorState {
  return {
    hoveredFace: null,
    draggingTarget: null,
    dragDestCell: null,
    statusMessage: null,
    statusExpiry: 0,
  };
}

// Called on mousemove in edit mode
export function handleEditorMouseMove(
  editorState: EditorState,
  px: number,
  py: number
): EditorState {
  if (editorState.draggingTarget) {
    return { ...editorState, dragDestCell: pixelToCell(px, py), hoveredFace: null };
  }
  const face = pixelToWallFace(px, py);
  return { ...editorState, hoveredFace: face ?? null, dragDestCell: null };
}

// Called on mousedown in edit mode. Returns updated state and whether a drag was started.
export function handleEditorMouseDown(
  gameState: GameState,
  editorState: EditorState,
  px: number,
  py: number
): { gameState: GameState; editorState: EditorState; startedDrag: boolean } {
  // If near a wall edge, toggle wall immediately (don't start drag)
  const wallFace = pixelToWallFace(px, py);
  if (wallFace) {
    const { pos, face } = wallFace;
    if (
      (face === 'north' && pos.y === 0) ||
      (face === 'south' && pos.y === gameState.rows - 1) ||
      (face === 'west'  && pos.x === 0) ||
      (face === 'east'  && pos.x === gameState.cols - 1)
    ) {
      return { gameState, editorState, startedDrag: false };
    }
    const cells = gameState.cells.map(row => row.map(cell => ({ walls: { ...cell.walls } })));
    toggleWall(cells, gameState.cols, gameState.rows, pos.x, pos.y, face);
    return { gameState: { ...gameState, cells }, editorState, startedDrag: false };
  }

  // Check if mousedown is on a cell containing a target → start drag
  const cell = pixelToCell(px, py);
  const target = gameState.targets.find(t => t.pos.x === cell.x && t.pos.y === cell.y);
  if (target) {
    const newEditorState: EditorState = {
      ...editorState,
      draggingTarget: target,
      dragDestCell: { ...cell },
      hoveredFace: null,
    };
    return { gameState, editorState: newEditorState, startedDrag: true };
  }

  return { gameState, editorState, startedDrag: false };
}

// Called on mouseup in edit mode when a drag was active
export function handleEditorMouseUp(
  gameState: GameState,
  editorState: EditorState,
  px: number,
  py: number
): { gameState: GameState; editorState: EditorState } {
  const cleared: EditorState = { ...editorState, draggingTarget: null, dragDestCell: null };

  if (!editorState.draggingTarget) return { gameState, editorState: cleared };

  const dest = pixelToCell(px, py);
  const src = editorState.draggingTarget.pos;

  // Same cell → cancel (no-op)
  if (dest.x === src.x && dest.y === src.y) {
    return { gameState, editorState: cleared };
  }

  // Destination occupied by a different target → cancel
  const occupant = gameState.targets.find(t => t.pos.x === dest.x && t.pos.y === dest.y);
  if (occupant) {
    return { gameState, editorState: cleared };
  }

  // Move the target
  const draggedId = editorState.draggingTarget.id;
  const targets = gameState.targets.map(t =>
    t.id === draggedId ? { ...t, pos: { ...dest } } : t
  );
  return { gameState: { ...gameState, targets }, editorState: cleared };
}

// Target cycle order: all 16 IDs in sequence
const ALL_COLORS: DotColor[] = ['red', 'blue', 'green', 'yellow'];
const TARGET_CYCLE: TargetId[] = ALL_COLORS.flatMap(
  color => ([1, 2, 3, 4] as const).map(n => `${color}-${n}` as TargetId)
);

// Right-click: cycle target ID on a cell, or place new target, or remove
export function handleEditorRightClick(
  gameState: GameState,
  pos: Vec2
): GameState {
  const existing = gameState.targets.find(
    t => t.pos.x === pos.x && t.pos.y === pos.y
  );

  if (!existing) {
    const usedIds = new Set(gameState.targets.map(t => t.id));
    const nextId = TARGET_CYCLE.find(id => !usedIds.has(id));
    if (!nextId) return gameState;
    return { ...gameState, targets: [...gameState.targets, makeTarget(nextId, pos)] };
  }

  const usedElsewhere = new Set(
    gameState.targets
      .filter(t => !(t.pos.x === pos.x && t.pos.y === pos.y))
      .map(t => t.id)
  );

  const currentIdx = TARGET_CYCLE.indexOf(existing.id);
  let nextId: TargetId | null = null;
  for (let i = 1; i <= TARGET_CYCLE.length; i++) {
    const candidate = TARGET_CYCLE[(currentIdx + i) % TARGET_CYCLE.length];
    if (!usedElsewhere.has(candidate)) {
      nextId = candidate;
      break;
    }
  }

  if (!nextId) {
    return {
      ...gameState,
      targets: gameState.targets.filter(t => !(t.pos.x === pos.x && t.pos.y === pos.y)),
    };
  }

  return {
    ...gameState,
    targets: gameState.targets.map(t =>
      t.pos.x === pos.x && t.pos.y === pos.y ? makeTarget(nextId!, pos) : t
    ),
  };
}

function makeTarget(id: TargetId, pos: Vec2): Target {
  const [colorStr, numStr] = id.split('-') as [DotColor, string];
  return { id, color: colorStr, number: parseInt(numStr) as 1|2|3|4, pos: { ...pos } };
}

export function setEditorStatus(
  editorState: EditorState,
  message: string,
  durationMs = 1500
): EditorState {
  return { ...editorState, statusMessage: message, statusExpiry: Date.now() + durationMs };
}
