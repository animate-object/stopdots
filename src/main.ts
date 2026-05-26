import {
  createEditorState,
  handleEditorMouseDown,
  handleEditorMouseMove,
  handleEditorMouseUp,
  handleEditorRightClick,
  setEditorStatus,
} from './game/editor';
import type { EditorState } from './game/editor';
import { createInputHandler } from './game/input';
import { exportLevel, loadLevel, levelToGameState } from './game/level';
import { canvasPos, CELL_SIZE, hitTest } from './game/mouse';
import { createRenderer } from './game/renderer';
import { advanceRound, confirmBid, deselect, moveDot, resetRound, restartGame, selectDot } from './game/state';
import type { GameState } from './game/types';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = createRenderer(canvas);
const input = createInputHandler();

let state: GameState;
let editorState: EditorState = createEditorState();
let editDragging = false;
let bidDraft = '';

// Bid input — handles digit entry during 'bidding' phase
window.addEventListener('keydown', (e) => {
  if (!state || state.mode !== 'play' || state.phase !== 'bidding') return;
  if (e.key >= '0' && e.key <= '9') {
    e.preventDefault();
    if (bidDraft.length < 2) bidDraft += e.key;
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    bidDraft = bidDraft.slice(0, -1);
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const n = parseInt(bidDraft);
    if (n > 0) {
      state = confirmBid(state, n);
      bidDraft = '';
    }
  }
});

// Hidden file input for level loading
const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = '.json';
fileInput.style.display = 'none';
document.body.appendChild(fileInput);
fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const json = JSON.parse(e.target?.result as string);
      state = levelToGameState(loadLevel(json));
      renderer.resize(state.cols, state.rows);
      editorState = createEditorState();
      editDragging = false;
    } catch (err) {
      console.error('Failed to load level:', err);
    }
  };
  reader.readAsText(file);
  fileInput.value = '';
});

async function init() {
  try {
    const res = await fetch('/levels/default.json');
    const json = await res.json();
    state = levelToGameState(loadLevel(json));
  } catch {
    state = levelToGameState(loadLevel(makeFallbackLevel()));
  }
  renderer.resize(state.cols, state.rows);
  loop();
}

// --- Mouse events ---

canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  if (state.mode !== 'edit') return;
  const { x: px, y: py } = canvasPos(canvas, e);
  const result = handleEditorMouseDown(state, editorState, px, py);
  state = result.gameState;
  editorState = result.editorState;
  editDragging = result.startedDrag;
});

canvas.addEventListener('mouseup', (e) => {
  if (e.button !== 0) return;
  if (state.mode !== 'edit') return;
  if (!editDragging) return;
  const { x: px, y: py } = canvasPos(canvas, e);
  const result = handleEditorMouseUp(state, editorState, px, py);
  state = result.gameState;
  editorState = result.editorState;
  editDragging = false;
});

canvas.addEventListener('click', (e) => {
  const { x: px, y: py } = canvasPos(canvas, e);

  if (state.mode === 'edit') return;
  if (state.phase !== 'playing') return;

  const hit = hitTest(state, px, py, 'play');

  if (hit.kind === 'dot') {
    state = state.selection?.color === hit.color
      ? deselect(state)
      : selectDot(state, hit.color);
  } else if (hit.kind === 'ray') {
    state = moveDot(state, hit.color, hit.endpoint);
  } else {
    state = deselect(state);
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.mode !== 'edit') return;
  const { x: px, y: py } = canvasPos(canvas, e);
  const x = Math.floor(px / CELL_SIZE);
  const y = Math.floor(py / CELL_SIZE);
  state = handleEditorRightClick(state, { x, y });
});

canvas.addEventListener('mousemove', (e) => {
  if (state.mode !== 'edit') return;
  const { x: px, y: py } = canvasPos(canvas, e);
  editorState = handleEditorMouseMove(editorState, px, py);
});

// Cancel drag if mouse leaves canvas
canvas.addEventListener('mouseleave', () => {
  if (editDragging) {
    editorState = { ...editorState, draggingTarget: null, dragDestCell: null };
    editDragging = false;
  }
});

// --- rAF loop ---

function loop() {
  const ev = input.consume();

  if (ev?.type === 'toggle_mode') {
    editDragging = false;
    state = { ...state, mode: state.mode === 'play' ? 'edit' : 'play', selection: null };
    canvas.style.outline = state.mode === 'edit' ? '2px solid #f39c12' : 'none';
    editorState = createEditorState();
  }

  if (ev?.type === 'export_level' && state.mode === 'edit') {
    const name = prompt('Save level as:', 'level') ?? '';
    if (!name.trim()) return;
    const data = exportLevel(state);
    const json = JSON.stringify(data, null, 2);
    downloadJson(json, name.trim().endsWith('.json') ? name.trim() : `${name.trim()}.json`);
    editorState = setEditorStatus(editorState, 'Saved!');
  }

  if (ev?.type === 'load_level' && state.mode === 'edit') {
    fileInput.click();
  }

  if (ev?.type === 'reset_round' && state.mode === 'play' &&
      (state.phase === 'playing' || state.phase === 'round_solved')) {
    state = resetRound(state);
    bidDraft = state.bid !== null ? String(state.bid) : '';
  }

  if (ev?.type === 'advance_round' && state.phase === 'round_solved') {
    state = advanceRound(state);
    bidDraft = '';
  }

  if (ev?.type === 'advance_round' && state.phase === 'game_over') {
    state = restartGame(state);
    bidDraft = '';
  }

  renderer.render(state, editorState, bidDraft);
  requestAnimationFrame(loop);
}

init();

// --- Helpers ---

function downloadJson(json: string, filename: string) {
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function makeFallbackLevel() {
  const colors = ['red', 'blue', 'green', 'yellow'] as const;
  const targets = colors.flatMap((color, ci) =>
    [1, 2, 3, 4].map((n, ni) => ({
      id: `${color}-${n}` as `${typeof color}-${1|2|3|4}`,
      x: 2 + ci * 3 + ni,
      y: 2 + ci * 3,
    }))
  );
  return { cols: 16, rows: 16, walls: [], targets };
}
