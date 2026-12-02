import { SIZE, type Grid } from '../engine/board';
import { LEVELS, type Level } from '../engine/generator';
import type { Game } from './game';

export const STORAGE_KEY = 'sudoku-estudio:v2';
const MAX_HISTORY = 24;

export interface LevelStats {
  wins: number;
  best: number | null;
}

export interface CompletedEntry {
  id: string;
  level: Level;
  seconds: number;
  mistakes: number;
  hintsUsed: number;
  finishedAt: number;
  given: Grid;
  solution: Grid;
}

export type HistoryFilter = 'todos' | Level;

export interface AppState {
  version: 2;
  activeLevel: Level;
  notesMode: boolean;
  selected: number;
  historyFilter: HistoryFilter;
  games: Record<Level, Game | null>;
  stats: Record<Level, LevelStats>;
  completed: CompletedEntry[];
}

export function initialState(): AppState {
  return {
    version: 2,
    activeLevel: 'basico',
    notesMode: false,
    selected: 40,
    historyFilter: 'todos',
    games: { basico: null, intermedio: null, pro: null },
    stats: {
      basico: { wins: 0, best: null },
      intermedio: { wins: 0, best: null },
      pro: { wins: 0, best: null },
    },
    completed: [],
  };
}

const isLevel = (v: unknown): v is Level => LEVELS.includes(v as Level);
const isGrid = (v: unknown): v is Grid =>
  Array.isArray(v) && v.length === SIZE && v.every((n) => Number.isInteger(n) && n >= 0 && n <= 9);

function isGame(v: unknown, level: Level): v is Game {
  const g = v as Game;
  return (
    !!g &&
    g.level === level &&
    isGrid(g.given) &&
    isGrid(g.solution) &&
    isGrid(g.board) &&
    Array.isArray(g.notes) &&
    g.notes.length === SIZE &&
    Array.isArray(g.hinted) &&
    Array.isArray(g.history) &&
    ['playing', 'won', 'lost'].includes(g.status) &&
    Number.isFinite(g.elapsed) &&
    Number.isFinite(g.mistakes) &&
    Number.isFinite(g.hintsLeft)
  );
}

/** Reads saved progress, keeping every part that is valid and dropping the rest. */
export function parseState(raw: string | null): AppState {
  const state = initialState();
  if (!raw) return state;
  let data: Partial<AppState>;
  try {
    data = JSON.parse(raw);
  } catch {
    return state;
  }
  if (!data || data.version !== 2) return state;

  if (isLevel(data.activeLevel)) state.activeLevel = data.activeLevel;
  state.notesMode = data.notesMode === true;
  if (Number.isInteger(data.selected) && data.selected! >= 0 && data.selected! < SIZE) state.selected = data.selected!;
  if (data.historyFilter === 'todos' || isLevel(data.historyFilter)) state.historyFilter = data.historyFilter;

  for (const level of LEVELS) {
    const game = data.games?.[level];
    if (isGame(game, level)) state.games[level] = game;
    const stats = data.stats?.[level];
    if (stats && Number.isInteger(stats.wins) && (stats.best === null || Number.isFinite(stats.best))) {
      state.stats[level] = { wins: stats.wins, best: stats.best };
    }
  }

  if (Array.isArray(data.completed)) {
    state.completed = data.completed
      .filter((e) => e && isLevel(e.level) && isGrid(e.solution) && isGrid(e.given) && Number.isFinite(e.finishedAt))
      .slice(0, MAX_HISTORY);
  }
  return state;
}

/** Stores a win in the level stats and at the front of the history. Returns true on a new best time. */
export function recordWin(state: AppState, game: Game, now = Date.now()): boolean {
  const stats = state.stats[game.level];
  stats.wins += 1;
  const record = stats.best === null || game.elapsed < stats.best;
  if (record) stats.best = game.elapsed;
  state.completed.unshift({
    id: `${game.id}-${now}`,
    level: game.level,
    seconds: game.elapsed,
    mistakes: game.mistakes,
    hintsUsed: game.hinted.length,
    finishedAt: now,
    given: game.given.slice(),
    solution: game.solution.slice(),
  });
  state.completed.length = Math.min(state.completed.length, MAX_HISTORY);
  return record;
}

/** Saves to localStorage; returns false when the browser refuses (private mode, quota, disabled). */
export function saveState(state: AppState, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): boolean {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    return !!storage;
  } catch {
    return false;
  }
}

export function loadState(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): AppState {
  try {
    return parseState(storage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return initialState();
  }
}
