import { CELL_SIZE } from './mouse';
import { BID_TIMER_INTERVAL_MS, BID_TIMER_MAX_INTERVALS, getActiveTarget, roundScorePreview } from './state';
import type { EditorState } from './editor';
import type { DotColor, Dot, GameState } from './types';

const C = CELL_SIZE;
const HALF = C / 2;

const DOT_COLORS: Record<DotColor, string> = {
  red:    '#e74c3c',
  blue:   '#3498db',
  green:  '#2ecc71',
  yellow: '#f1c40f',
};


export function createRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;

  function resize(cols: number, rows: number) {
    canvas.width  = cols * C;
    canvas.height = rows * C;
  }

  function render(
    state: GameState,
    editorState?: EditorState,
    bidDraft?: string,
  ) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawBackground(state);
    drawTargets(state, editorState?.draggingTarget?.id);
    drawRays(state);
    drawDots(state.dots, state.selection?.color);
    drawWalls(state);
    if (state.mode === 'edit' && editorState) drawEditOverlay(state, editorState);
    drawHUD(state);
    if (state.phase === 'bidding')      drawBidding(state, bidDraft ?? '');
    if (state.phase === 'round_solved') drawRoundSolved(state);
    if (state.phase === 'game_over')    drawGameOver(state);
  }

  // --- Layer 1+2: Background + checker ---
  function drawBackground(state: GameState) {
    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#1a1a2e' : '#1e1e30';
        ctx.fillRect(x * C, y * C, C, C);
      }
    }
  }

  // --- Layer 3: Targets ---
  function drawTargets(state: GameState, skipTargetId?: string) {
    const active = getActiveTarget(state);
    const t = Date.now() / 300;
    const pulse = Math.sin(t) * 0.3 + 0.7;

    for (const target of state.targets) {
      if (target.id === skipTargetId) continue;
      const cx = target.pos.x * C + HALF;
      const cy = target.pos.y * C + HALF;
      const isActive = target.id === active.id;
      const color = DOT_COLORS[target.color];

      // Background fill
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fillStyle = isActive
        ? `rgba(${hexToRgb(color)},0.85)`
        : `rgba(${hexToRgb(color)},0.3)`;
      ctx.fill();

      // Active ring
      if (isActive) {
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Number label
      ctx.fillStyle = isActive ? '#fff' : color;
      ctx.font = `bold 11px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(target.number), cx, cy);
    }
  }

  // --- Layer 4: Rays ---
  function drawRays(state: GameState) {
    if (!state.selection) return;
    const { color, rays } = state.selection;
    const dot = state.dots.find(d => d.color === color);
    if (!dot) return;

    const startX = dot.pos.x * C + HALF;
    const startY = dot.pos.y * C + HALF;
    const rayColor = DOT_COLORS[color];

    for (const ray of rays) {
      const endX = ray.endpoint.x * C + HALF;
      const endY = ray.endpoint.y * C + HALF;

      // Line
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = `rgba(${hexToRgb(rayColor)},0.45)`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoint circle
      ctx.beginPath();
      ctx.arc(endX, endY, 11, 0, Math.PI * 2);
      ctx.strokeStyle = rayColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = `rgba(${hexToRgb(rayColor)},0.2)`;
      ctx.fill();
    }
  }

  // --- Layer 5: Dots ---
  function drawDots(dots: Dot[], selectedColor?: DotColor) {
    for (const dot of dots) {
      const cx = dot.pos.x * C + HALF;
      const cy = dot.pos.y * C + HALF;
      const color = DOT_COLORS[dot.color];
      const selected = selectedColor === dot.color;

      if (selected) {
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // --- Layer 6: Walls ---
  function drawWalls(state: GameState) {
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';

    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        const cell = state.cells[y][x];
        if (cell.walls.north) drawWallSegment(x, y, 'north');
        if (cell.walls.west)  drawWallSegment(x, y, 'west');
      }
    }
    // Last row south + last col east
    for (let x = 0; x < state.cols; x++) {
      if (state.cells[state.rows - 1][x].walls.south) drawWallSegment(x, state.rows - 1, 'south');
    }
    for (let y = 0; y < state.rows; y++) {
      if (state.cells[y][state.cols - 1].walls.east) drawWallSegment(state.cols - 1, y, 'east');
    }
  }

  function drawWallSegment(x: number, y: number, face: 'north'|'south'|'east'|'west') {
    const px = x * C;
    const py = y * C;
    ctx.beginPath();
    switch (face) {
      case 'north': ctx.moveTo(px + 2, py);     ctx.lineTo(px + C - 2, py);     break;
      case 'south': ctx.moveTo(px + 2, py + C); ctx.lineTo(px + C - 2, py + C); break;
      case 'west':  ctx.moveTo(px,     py + 2); ctx.lineTo(px,     py + C - 2); break;
      case 'east':  ctx.moveTo(px + C, py + 2); ctx.lineTo(px + C, py + C - 2); break;
    }
    ctx.stroke();
  }

  // --- Layer 7: Edit overlay ---
  function drawEditOverlay(state: GameState, editorState: EditorState) {
    // Drag ghost: dim the target at its origin, draw preview at destination
    if (editorState.draggingTarget && editorState.dragDestCell) {
      const { draggingTarget: t, dragDestCell: dest } = editorState;
      const color = DOT_COLORS[t.color];

      // Ghost at origin
      const ox = t.pos.x * C + HALF;
      const oy = t.pos.y * C + HALF;
      ctx.beginPath();
      ctx.arc(ox, oy, 12, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${hexToRgb(color)},0.15)`;
      ctx.fill();

      // Preview at destination (if not occupied by a different target)
      const occupant = state.targets.find(
        tgt => tgt.pos.x === dest.x && tgt.pos.y === dest.y && tgt.id !== t.id
      );
      const dx = dest.x * C + HALF;
      const dy = dest.y * C + HALF;

      ctx.beginPath();
      ctx.arc(dx, dy, 12, 0, Math.PI * 2);
      ctx.fillStyle = occupant
        ? `rgba(${hexToRgb(color)},0.2)`
        : `rgba(${hexToRgb(color)},0.75)`;
      ctx.fill();

      if (!occupant) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(t.number), dx, dy);
      }
    }

    // Hovered face preview (wall toggle hint)
    if (editorState.hoveredFace) {
      const { pos, face } = editorState.hoveredFace;
      ctx.save();
      ctx.strokeStyle = 'rgba(243,156,18,0.7)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      drawWallSegment(pos.x, pos.y, face);
      ctx.restore();
    }

    // Edit mode label
    ctx.fillStyle = '#f39c12';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('[EDIT]', 6, 6);

    // Status message
    if (editorState.statusMessage && Date.now() < editorState.statusExpiry) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(canvas.width / 2 - 60, canvas.height - 30, 120, 24);
      ctx.fillStyle = '#f39c12';
      ctx.font = '12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(editorState.statusMessage, canvas.width / 2, canvas.height - 18);
    }
  }

  // --- Layer 8: HUD ---
  function drawHUD(state: GameState) {
    if (state.phase === 'game_over') return;
    const active = getActiveTarget(state);
    const color  = DOT_COLORS[active.color];

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, canvas.height - 28, canvas.width, 28);

    ctx.font = '13px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // Target indicator
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(12, canvas.height - 14, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(`${active.color[0].toUpperCase()}-${active.number}`, 24, canvas.height - 14);

    const bidStr   = state.bid !== null ? String(state.bid) : '?';
    const hasBest  = isFinite(state.bestMovesThisRound);
    const movesPart = hasBest
      ? `Attempt: ${state.movesThisRound}  |  Best: ${state.bestMovesThisRound}`
      : `Moves: ${state.movesThisRound}`;

    ctx.fillStyle = '#aaa';
    ctx.fillText(
      `Round ${state.round + 1}/16  |  ${movesPart}  |  Bid: ${bidStr}  |  Score: ${state.totalScore}`,
      70, canvas.height - 14
    );
  }

  // --- Bidding overlay (compact — fits in the walled-off center cells) ---
  function drawBidding(state: GameState, bidDraft: string) {
    const cx = canvas.width  / 2;
    const cy = canvas.height / 2;
    const w  = 96;
    const hasRetry = state.retryCount > 0;
    const h  = hasRetry ? 88 : 74;

    ctx.fillStyle = 'rgba(10,10,20,0.92)';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 8);
    ctx.fill();

    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';

    // Bid timer
    const elapsedMs = Date.now() - state.bidStartTime;
    const elapsedS  = Math.floor(elapsedMs / 1000);
    const penalty   = Math.min(Math.floor(elapsedMs / BID_TIMER_INTERVAL_MS), BID_TIMER_MAX_INTERVALS);
    const timerLabel = penalty > 0 ? `${elapsedS}s  +${penalty}` : `${elapsedS}s`;
    const warnS = Math.floor(BID_TIMER_INTERVAL_MS / 1000 * 0.6);
    ctx.fillStyle = penalty > 0 ? '#c0392b' : elapsedS >= warnS ? '#f39c12' : '#444';
    ctx.font = '10px monospace';
    ctx.fillText(timerLabel, cx, cy - (hasRetry ? 34 : 26));

    // "bid" label
    ctx.fillStyle = '#555';
    ctx.font = '10px monospace';
    ctx.fillText('bid', cx, cy - (hasRetry ? 16 : 10));

    // Number being typed
    const display = bidDraft.length > 0 ? bidDraft : '_';
    ctx.fillStyle = bidDraft.length > 0 ? '#fff' : '#333';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(display, cx, cy + (hasRetry ? 4 : 10));

    // Retry penalty (only when retrying)
    if (hasRetry) {
      ctx.fillStyle = '#c0392b';
      ctx.font = '10px monospace';
      ctx.fillText(`+${state.retryCount} retry`, cx, cy + 28);
    }
  }

  // --- Round solved overlay ---
  function drawRoundSolved(state: GameState) {
    const cx = canvas.width  / 2;
    const cy = canvas.height / 2;
    const w  = 340, h = 130;

    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 12);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const best    = state.bestMovesThisRound;
    const bid     = state.bid ?? best;
    const dev     = Math.abs(best - bid);
    const preview = roundScorePreview(state);
    const isNewBest = state.movesThisRound <= best;

    ctx.fillStyle = isNewBest ? '#2ecc71' : '#f1c40f';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(
      `Solved in ${state.movesThisRound} move${state.movesThisRound === 1 ? '' : 's'}${isNewBest && state.retryCount > 0 ? ' — new best!' : '!'}`,
      cx, cy - 38
    );

    // Score breakdown
    ctx.font = '13px monospace';
    ctx.fillStyle = '#888';
    const retryPart   = state.retryCount > 0        ? ` + ${state.retryCount} (retr${state.retryCount === 1 ? 'y' : 'ies'})` : '';
    const timePart    = state.bidTimePenalty > 0     ? ` + ${state.bidTimePenalty} (bid time)` : '';
    ctx.fillText(
      `${best} (best) + ${dev} (bid Δ)${retryPart}${timePart} = ${preview}`,
      cx, cy - 12
    );

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`Round score: ${preview}`, cx, cy + 12);

    ctx.fillStyle = '#666';
    ctx.font = '12px monospace';
    ctx.fillText('R — retry  ·  Space / Enter — next round', cx, cy + 40);
  }

  // --- Game over ---
  function drawGameOver(state: GameState) {
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cx = canvas.width  / 2;
    const cy = canvas.height / 2;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('Game Complete', cx, cy - 48);

    ctx.font = '18px monospace';
    ctx.fillStyle = '#f1c40f';
    ctx.fillText(`Score: ${state.totalScore}`, cx, cy - 8);

    ctx.font = '14px monospace';
    ctx.fillStyle = '#666';
    ctx.fillText(`Total moves made: ${state.totalMoves}`, cx, cy + 22);

    ctx.font = '13px monospace';
    ctx.fillStyle = '#555';
    ctx.fillText('Space / Enter to play again', cx, cy + 54);
  }

  return { resize, render };
}

export type Renderer = ReturnType<typeof createRenderer>;

// --- Utility ---
function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}
