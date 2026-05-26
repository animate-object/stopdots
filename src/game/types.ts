export type Vec2      = { x: number; y: number };
export type Direction = 'north' | 'south' | 'east' | 'west';
export type DotColor  = 'red' | 'blue' | 'green' | 'yellow';
export type TargetId  = `${DotColor}-${1|2|3|4}`;

export type WallSet = { north: boolean; south: boolean; east: boolean; west: boolean };
export type Cell    = { walls: WallSet };

export type Dot    = { color: DotColor; pos: Vec2 };
export type Target = { id: TargetId; color: DotColor; number: 1|2|3|4; pos: Vec2 };
export type Ray    = { direction: Direction; endpoint: Vec2 };

export type Selection = { color: DotColor; rays: Ray[] };

export type GamePhase = 'bidding' | 'playing' | 'round_solved' | 'game_over';
export type AppMode   = 'play' | 'edit';

export interface GameState {
  cols: number;
  rows: number;
  cells: Cell[][];
  targets: Target[];
  dots: Dot[];
  targetOrder: number[];
  phase: GamePhase;
  round: number;
  movesThisRound: number;     // current attempt's move count
  bestMovesThisRound: number; // best solve this round (Infinity = not yet solved)
  totalMoves: number;         // every move ever made, including retries (raw effort counter)
  totalScore: number;         // sum of roundScores for completed rounds
  bid: number | null;         // player's current bid for this round
  retryCount: number;         // resets this round (each adds +1 to round score)
  bidStartTime: number;       // Date.now() when current bidding phase began
  bidTimePenalty: number;     // floor(elapsed_ms / BID_TIMER_MS) at time of bid confirmation
  roundStartDots: Dot[];      // dot positions at round start (for R reset)
  roundSolveDots: Dot[] | null; // dot positions when last solved (for advancing)
  selection: Selection | null;
  mode: AppMode;
}

export interface WallEntry   { x: number; y: number; face: Direction }
export interface TargetEntry { id: TargetId; x: number; y: number }
export interface LevelData   { cols: number; rows: number; walls: WallEntry[]; targets: TargetEntry[] }
