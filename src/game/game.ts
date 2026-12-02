import { PEERS, SIZE, bit, type Grid } from '../engine/board';
import type { Level, Puzzle } from '../engine/generator';
import { LogicBoard, type SingleKind } from '../engine/logic';

export const MAX_MISTAKES = 3;
export const HINTS_PER_GAME = 3;

export type Status = 'playing' | 'won' | 'lost';

/** What a cell looked like before a move, so the move can be undone. */
export interface Move {
  index: number;
  value: number;
  notes: number;
  /** Peer cells whose pencil marks the move cleared: [index, previous notes]. */
  peers: [number, number][];
}

export interface Game {
  id: string;
  level: Level;
  seed: number;
  given: Grid;
  solution: Grid;
  board: Grid;
  /** Pencil marks per cell as a 9-bit mask (bit 0 = digit 1). */
  notes: number[];
  /** Cells revealed by a hint; they can no longer be changed. */
  hinted: number[];
  mistakes: number;
  hintsLeft: number;
  elapsed: number;
  status: Status;
  history: Move[];
  startedAt: number;
}

export type Outcome = 'ignored' | 'note' | 'placed' | 'mistake' | 'won' | 'lost';

export interface Hint {
  index: number;
  digit: number;
  reason: SingleKind | 'selected' | 'next';
}

export function newGame(puzzle: Puzzle, now = Date.now()): Game {
  return {
    id: `${puzzle.level}-${puzzle.seed}`,
    level: puzzle.level,
    seed: puzzle.seed,
    given: puzzle.given.slice(),
    solution: puzzle.solution.slice(),
    board: puzzle.given.slice(),
    notes: new Array<number>(SIZE).fill(0),
    hinted: [],
    mistakes: 0,
    hintsLeft: HINTS_PER_GAME,
    elapsed: 0,
    status: 'playing',
    history: [],
    startedAt: now,
  };
}

export const isLocked = (g: Game, i: number): boolean => g.given[i] !== 0 || g.hinted.includes(i);
export const isWrong = (g: Game, i: number): boolean => g.board[i] !== 0 && g.board[i] !== g.solution[i];
const isSolved = (g: Game): boolean => g.board.every((v, i) => v === g.solution[i]);

/** Removes a digit from the pencil marks of a cell's peers and returns what changed. */
function clearPeerNotes(g: Game, i: number, digit: number): [number, number][] {
  const changed: [number, number][] = [];
  for (const p of PEERS[i]) {
    if (g.notes[p] & bit(digit)) {
      changed.push([p, g.notes[p]]);
      g.notes[p] &= ~bit(digit);
    }
  }
  return changed;
}

/** Writes a digit (or toggles a pencil mark) in a cell. Mutates the game. */
export function enterDigit(g: Game, i: number, digit: number, notesMode: boolean): Outcome {
  if (g.status !== 'playing' || isLocked(g, i) || digit < 1 || digit > 9) return 'ignored';

  if (notesMode) {
    if (g.board[i] !== 0) return 'ignored';
    g.history.push({ index: i, value: 0, notes: g.notes[i], peers: [] });
    g.notes[i] ^= bit(digit);
    return 'note';
  }

  if (g.board[i] === digit) return 'ignored';
  const move: Move = { index: i, value: g.board[i], notes: g.notes[i], peers: [] };
  g.board[i] = digit;
  g.notes[i] = 0;
  g.history.push(move);

  if (digit !== g.solution[i]) {
    g.mistakes += 1;
    if (g.mistakes >= MAX_MISTAKES) {
      g.status = 'lost';
      return 'lost';
    }
    return 'mistake';
  }

  move.peers = clearPeerNotes(g, i, digit);
  if (isSolved(g)) {
    g.status = 'won';
    return 'won';
  }
  return 'placed';
}

export function erase(g: Game, i: number): boolean {
  if (g.status !== 'playing' || isLocked(g, i)) return false;
  if (g.board[i] === 0 && g.notes[i] === 0) return false;
  g.history.push({ index: i, value: g.board[i], notes: g.notes[i], peers: [] });
  g.board[i] = 0;
  g.notes[i] = 0;
  return true;
}

/** Reverts the last move and returns the cell it touched, or null. Mistakes stay counted. */
export function undo(g: Game): number | null {
  if (g.status !== 'playing') return null;
  while (g.history.length) {
    const move = g.history.pop()!;
    if (isLocked(g, move.index)) continue; // a hint has since fixed this cell
    g.board[move.index] = move.value;
    g.notes[move.index] = move.notes;
    for (const [p, notes] of move.peers) g.notes[p] = notes;
    return move.index;
  }
  return null;
}

/**
 * Picks the cell to reveal: the selected one when it is empty or wrong,
 * otherwise the next cell a person could fill by logic (a single).
 */
export function findHint(g: Game, selected: number | null): Hint | null {
  if (g.status !== 'playing' || g.hintsLeft <= 0) return null;
  if (selected !== null && !isLocked(g, selected) && g.board[selected] !== g.solution[selected]) {
    return { index: selected, digit: g.solution[selected], reason: 'selected' };
  }
  // Only correct digits count as known when looking for the next logical step.
  const known = g.board.map((v, i) => (v === g.solution[i] ? v : 0));
  const single = new LogicBoard(known).findSingle();
  if (single) return { index: single.index, digit: single.digit, reason: single.kind };
  const next = g.board.findIndex((v, i) => v !== g.solution[i]);
  return next === -1 ? null : { index: next, digit: g.solution[next], reason: 'next' };
}

export function applyHint(g: Game, hint: Hint): Outcome {
  g.board[hint.index] = hint.digit;
  g.notes[hint.index] = 0;
  g.hinted.push(hint.index);
  g.hintsLeft -= 1;
  clearPeerNotes(g, hint.index, hint.digit);
  if (isSolved(g)) {
    g.status = 'won';
    return 'won';
  }
  return 'placed';
}

/** Same puzzle from the start: digits, notes, mistakes, hints and time are reset. */
export function restart(g: Game): void {
  g.board = g.given.slice();
  g.notes = new Array<number>(SIZE).fill(0);
  g.hinted = [];
  g.mistakes = 0;
  g.hintsLeft = HINTS_PER_GAME;
  g.elapsed = 0;
  g.status = 'playing';
  g.history = [];
}

/** Share of the empty cells that hold the right digit, 0-100. */
export function progress(g: Game): number {
  let open = 0;
  let right = 0;
  for (let i = 0; i < SIZE; i++) {
    if (g.given[i]) continue;
    open++;
    if (g.board[i] === g.solution[i]) right++;
  }
  return open ? Math.round((right / open) * 100) : 100;
}

/** How many of each digit are still missing (index 1-9). */
export function remainingByDigit(g: Game): number[] {
  const left = new Array<number>(10).fill(9);
  left[0] = 0;
  g.board.forEach((v, i) => {
    if (v && v === g.solution[i]) left[v]--;
  });
  return left;
}

/** True once the player has done anything worth confirming before throwing it away. */
export const hasProgress = (g: Game): boolean =>
  g.status === 'playing' && (g.history.length > 0 || g.hinted.length > 0 || g.mistakes > 0);
