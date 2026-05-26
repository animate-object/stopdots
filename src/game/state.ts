import { computeRays, applyMove } from './movement';
import type { DotColor, Dot, GameState, Target, Vec2 } from './types';

export const BID_TIMER_INTERVAL_MS  = 30_000; // +1 penalty per interval
export const BID_TIMER_MAX_INTERVALS = 5;      // penalty capped at this many intervals

export function getActiveTarget(state: GameState): Target {
  return state.targets[state.targetOrder[state.round]];
}

export function confirmBid(state: GameState, bid: number): GameState {
  const elapsed = Date.now() - state.bidStartTime;
  const bidTimePenalty = Math.min(
    Math.floor(elapsed / BID_TIMER_INTERVAL_MS),
    BID_TIMER_MAX_INTERVALS,
  );
  return { ...state, bid, bidTimePenalty, phase: 'playing' };
}

export function selectDot(state: GameState, color: DotColor): GameState {
  const dot = state.dots.find(d => d.color === color);
  if (!dot) return state;
  const rays = computeRays(state.cells, state.cols, state.rows, state.dots, dot);
  return { ...state, selection: { color, rays } };
}

export function deselect(state: GameState): GameState {
  return { ...state, selection: null };
}

export function moveDot(state: GameState, color: DotColor, newPos: Vec2): GameState {
  const dots = applyMove(state.dots, color, newPos);
  const movesThisRound = state.movesThisRound + 1;
  const totalMoves     = state.totalMoves + 1;

  const activeTarget = getActiveTarget(state);
  const won =
    color === activeTarget.color &&
    newPos.x === activeTarget.pos.x &&
    newPos.y === activeTarget.pos.y;

  if (won) {
    const bestMovesThisRound = Math.min(state.bestMovesThisRound, movesThisRound);
    return {
      ...state,
      dots,
      movesThisRound,
      bestMovesThisRound,
      totalMoves,
      selection: null,
      phase: 'round_solved',
      roundSolveDots: dots,
    };
  }

  return { ...state, dots, movesThisRound, totalMoves, selection: null };
}

export function resetRound(state: GameState): GameState {
  return {
    ...state,
    dots: state.roundStartDots.map(d => ({ ...d, pos: { ...d.pos } })),
    movesThisRound: 0,
    selection: null,
    phase: 'bidding',
    retryCount: state.retryCount + 1,
    bidStartTime: Date.now(),
    bidTimePenalty: 0,
  };
}

export function advanceRound(state: GameState): GameState {
  if (!state.roundSolveDots) return state;

  const best       = state.bestMovesThisRound;
  const bid        = state.bid ?? best;
  const roundScore = best + Math.abs(best - bid) + state.retryCount + state.bidTimePenalty;
  const totalScore = state.totalScore + roundScore;
  const nextRound  = state.round + 1;

  if (nextRound >= 16) {
    return { ...state, totalScore, phase: 'game_over' };
  }

  const roundStartDots = state.roundSolveDots.map(d => ({ ...d, pos: { ...d.pos } }));
  return {
    ...state,
    dots: roundStartDots,
    roundStartDots,
    roundSolveDots: null,
    phase: 'bidding',
    round: nextRound,
    movesThisRound: 0,
    bestMovesThisRound: Infinity,
    totalScore,
    bid: null,
    retryCount: 0,
    bidStartTime: Date.now(),
    bidTimePenalty: 0,
    selection: null,
  };
}

export function roundScorePreview(state: GameState): number {
  const best = state.bestMovesThisRound;
  const bid  = state.bid ?? best;
  return best + Math.abs(best - bid) + state.retryCount + state.bidTimePenalty;
}

export function restartGame(state: GameState): GameState {
  const targetOrder = [...state.targetOrder];
  for (let i = targetOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [targetOrder[i], targetOrder[j]] = [targetOrder[j], targetOrder[i]];
  }

  const occupiedByTarget = new Set(state.targets.map(t => `${t.pos.x},${t.pos.y}`));
  const allCells: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      if (!occupiedByTarget.has(`${x},${y}`)) allCells.push({ x, y });
    }
  }
  for (let i = allCells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allCells[i], allCells[j]] = [allCells[j], allCells[i]];
  }

  const colors: DotColor[] = ['red', 'blue', 'green', 'yellow'];
  const dots: Dot[] = colors.map((color, i) => ({ color, pos: allCells[i] }));
  const roundStartDots = dots.map(d => ({ ...d, pos: { ...d.pos } }));

  return {
    ...state,
    dots,
    roundStartDots,
    roundSolveDots: null,
    targetOrder,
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
  };
}
