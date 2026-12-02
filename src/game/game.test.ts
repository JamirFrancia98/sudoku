import { describe, expect, it } from 'vitest';
import { bit } from '../engine/board';
import { generatePuzzle } from '../engine/generator';
import {
  HINTS_PER_GAME,
  MAX_MISTAKES,
  applyHint,
  enterDigit,
  erase,
  findHint,
  hasProgress,
  newGame,
  progress,
  remainingByDigit,
  restart,
  undo,
} from './game';
import { initialState, parseState, recordWin, saveState, STORAGE_KEY } from './store';

const fresh = () => newGame(generatePuzzle('intermedio', 2024), 0);
const emptyCells = (g: ReturnType<typeof fresh>) => g.board.flatMap((v, i) => (v ? [] : [i]));
const wrongDigit = (g: ReturnType<typeof fresh>, i: number) => (g.solution[i] % 9) + 1;

describe('playing a game', () => {
  it('accepts correct digits and clears the matching notes in peer cells', () => {
    const g = fresh();
    const [a, b] = emptyCells(g);
    const d = g.solution[a];
    // Find an empty peer of `a` and give it a pencil mark for d.
    const peer = emptyCells(g).find((i) => i !== a && (Math.floor(i / 9) === Math.floor(a / 9)))!;
    expect(enterDigit(g, peer, d, true)).toBe('note');
    expect(g.notes[peer] & bit(d)).toBeTruthy();

    expect(enterDigit(g, a, d, false)).toBe('placed');
    expect(g.board[a]).toBe(d);
    expect(g.notes[peer] & bit(d)).toBe(0);
    expect(enterDigit(g, a, d, false)).toBe('ignored');
    expect(b).toBeDefined();
  });

  it('ignores given cells', () => {
    const g = fresh();
    const given = g.given.findIndex((v) => v !== 0);
    expect(enterDigit(g, given, 1, false)).toBe('ignored');
    expect(erase(g, given)).toBe(false);
  });

  it('ends the game after the third mistake', () => {
    const g = fresh();
    const cells = emptyCells(g);
    for (let k = 0; k < MAX_MISTAKES - 1; k++) {
      expect(enterDigit(g, cells[k], wrongDigit(g, cells[k]), false)).toBe('mistake');
    }
    expect(enterDigit(g, cells[2], wrongDigit(g, cells[2]), false)).toBe('lost');
    expect(g.status).toBe('lost');
    expect(enterDigit(g, cells[3], g.solution[cells[3]], false)).toBe('ignored');
  });

  it('wins when the last cell is filled', () => {
    const g = fresh();
    const cells = emptyCells(g);
    cells.slice(0, -1).forEach((i) => expect(enterDigit(g, i, g.solution[i], false)).toBe('placed'));
    const last = cells[cells.length - 1];
    expect(enterDigit(g, last, g.solution[last], false)).toBe('won');
    expect(progress(g)).toBe(100);
    expect(remainingByDigit(g).slice(1)).toEqual(new Array(9).fill(0));
  });

  it('undoes digits, notes and the peer notes a digit cleared', () => {
    const g = fresh();
    const [a] = emptyCells(g);
    const d = g.solution[a];
    const peer = emptyCells(g).find((i) => i !== a && i % 9 === a % 9)!;
    enterDigit(g, peer, d, true);
    enterDigit(g, a, d, false);
    expect(undo(g)).toBe(a);
    expect(g.board[a]).toBe(0);
    expect(g.notes[peer] & bit(d)).toBeTruthy();
    expect(undo(g)).toBe(peer);
    expect(g.notes[peer]).toBe(0);
    expect(undo(g)).toBeNull();
  });

  it('keeps mistakes counted after undo', () => {
    const g = fresh();
    const [a] = emptyCells(g);
    enterDigit(g, a, wrongDigit(g, a), false);
    undo(g);
    expect(g.board[a]).toBe(0);
    expect(g.mistakes).toBe(1);
  });
});

describe('hints', () => {
  it('reveals the selected cell when it is empty', () => {
    const g = fresh();
    const [a] = emptyCells(g);
    const hint = findHint(g, a)!;
    expect(hint).toEqual({ index: a, digit: g.solution[a], reason: 'selected' });
    applyHint(g, hint);
    expect(g.board[a]).toBe(g.solution[a]);
    expect(g.hintsLeft).toBe(HINTS_PER_GAME - 1);
    expect(enterDigit(g, a, wrongDigit(g, a), false)).toBe('ignored');
  });

  it('otherwise points to a cell that can be found by logic', () => {
    const g = fresh();
    const given = g.given.findIndex((v) => v !== 0);
    const hint = findHint(g, given)!;
    expect(['naked', 'row', 'col', 'box']).toContain(hint.reason);
    expect(hint.digit).toBe(g.solution[hint.index]);
  });

  it('runs out', () => {
    const g = fresh();
    for (let k = 0; k < HINTS_PER_GAME; k++) applyHint(g, findHint(g, null)!);
    expect(findHint(g, null)).toBeNull();
  });

  it('cannot be undone, even through an older move on the same cell', () => {
    const g = fresh();
    const [a] = emptyCells(g);
    enterDigit(g, a, 1, true); // note on a
    applyHint(g, findHint(g, a)!);
    expect(undo(g)).toBeNull();
    expect(g.board[a]).toBe(g.solution[a]);
  });
});

describe('restart', () => {
  it('returns the same puzzle to its starting point', () => {
    const g = fresh();
    const [a, b] = emptyCells(g);
    enterDigit(g, a, wrongDigit(g, a), false);
    applyHint(g, findHint(g, b)!);
    g.elapsed = 99;
    expect(hasProgress(g)).toBe(true);
    restart(g);
    expect(g.board).toEqual(g.given);
    expect(g).toMatchObject({ mistakes: 0, hintsLeft: HINTS_PER_GAME, elapsed: 0, status: 'playing', hinted: [] });
    expect(hasProgress(g)).toBe(false);
  });
});

describe('saved state', () => {
  it('round-trips through storage', () => {
    const state = initialState();
    state.games.pro = newGame(generatePuzzle('pro', 5), 0);
    state.activeLevel = 'pro';
    const store = new Map<string, string>();
    expect(saveState(state, { setItem: (k, v) => store.set(k, v) })).toBe(true);
    expect(parseState(store.get(STORAGE_KEY)!)).toEqual(state);
  });

  it('falls back to a clean state for broken or old data', () => {
    expect(parseState('{nope')).toEqual(initialState());
    expect(parseState(JSON.stringify({ levels: {}, completedHistory: [] }))).toEqual(initialState());
    const partial = parseState(JSON.stringify({ version: 2, activeLevel: 'pro', games: { basico: { level: 'basico' } } }));
    expect(partial.activeLevel).toBe('pro');
    expect(partial.games.basico).toBeNull();
  });

  it('reports when the browser refuses to save', () => {
    expect(saveState(initialState(), { setItem: () => { throw new Error('quota'); } })).toBe(false);
  });

  it('records wins, best times and history', () => {
    const state = initialState();
    const g = fresh();
    g.elapsed = 300;
    expect(recordWin(state, g, 1000)).toBe(true);
    g.elapsed = 400;
    expect(recordWin(state, g, 2000)).toBe(false);
    expect(state.stats.intermedio).toEqual({ wins: 2, best: 300 });
    expect(state.completed.map((e) => e.finishedAt)).toEqual([2000, 1000]);
  });
});
