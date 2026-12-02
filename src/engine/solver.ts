import { ALL_CANDIDATES, SIZE, bit, boxOf, colOf, popcount, rowOf, type Grid } from './board';
import { shuffle, type Rng } from './random';

/**
 * Backtracking search over row/column/box bitmasks, always branching on the
 * empty cell with the fewest candidates. Fast enough to count solutions
 * after every cell removal while generating a puzzle.
 */
class Search {
  private rows = new Array<number>(9).fill(0);
  private cols = new Array<number>(9).fill(0);
  private boxes = new Array<number>(9).fill(0);
  readonly cells: Grid;
  valid = true;

  constructor(grid: Grid) {
    this.cells = grid.slice();
    for (let i = 0; i < SIZE; i++) {
      const v = this.cells[i];
      if (!v) continue;
      const m = bit(v);
      const r = rowOf(i);
      const c = colOf(i);
      const b = boxOf(i);
      if ((this.rows[r] | this.cols[c] | this.boxes[b]) & m) this.valid = false;
      this.rows[r] |= m;
      this.cols[c] |= m;
      this.boxes[b] |= m;
    }
  }

  private candidates(i: number): number {
    return ALL_CANDIDATES & ~(this.rows[rowOf(i)] | this.cols[colOf(i)] | this.boxes[boxOf(i)]);
  }

  private place(i: number, d: number): void {
    const m = bit(d);
    this.cells[i] = d;
    this.rows[rowOf(i)] |= m;
    this.cols[colOf(i)] |= m;
    this.boxes[boxOf(i)] |= m;
  }

  private remove(i: number, d: number): void {
    const m = ~bit(d);
    this.cells[i] = 0;
    this.rows[rowOf(i)] &= m;
    this.cols[colOf(i)] &= m;
    this.boxes[boxOf(i)] &= m;
  }

  /** Returns the next cell to branch on, -1 when full, -2 on a dead end. */
  private pickCell(): number {
    let best = -1;
    let bestCount = 10;
    for (let i = 0; i < SIZE; i++) {
      if (this.cells[i]) continue;
      const n = popcount(this.candidates(i));
      if (n === 0) return -2;
      if (n < bestCount) {
        best = i;
        bestCount = n;
        if (n === 1) break;
      }
    }
    return best;
  }

  /** Counts solutions up to `limit`; keeps the first one found in `first`. */
  count(limit: number, first: { grid: Grid | null }, rng?: Rng): number {
    const i = this.pickCell();
    if (i === -2) return 0;
    if (i === -1) {
      if (!first.grid) first.grid = this.cells.slice();
      return 1;
    }
    let digits: number[] = [];
    const mask = this.candidates(i);
    for (let d = 1; d <= 9; d++) if (mask & bit(d)) digits.push(d);
    if (rng) digits = shuffle(digits, rng);

    let total = 0;
    for (const d of digits) {
      this.place(i, d);
      total += this.count(limit - total, first, rng);
      this.remove(i, d);
      if (total >= limit) break;
    }
    return total;
  }
}

/** Number of solutions, stopping once `limit` is reached (2 is enough to test uniqueness). */
export function countSolutions(grid: Grid, limit = 2): number {
  const search = new Search(grid);
  if (!search.valid) return 0;
  return search.count(limit, { grid: null });
}

export const hasUniqueSolution = (grid: Grid): boolean => countSolutions(grid, 2) === 1;

/** One solution of the grid, or null when it has none. */
export function solve(grid: Grid): Grid | null {
  const search = new Search(grid);
  if (!search.valid) return null;
  const first = { grid: null as Grid | null };
  search.count(1, first);
  return first.grid;
}

/** A random, completely filled valid grid. */
export function randomSolution(rng: Rng): Grid {
  const search = new Search(new Array(SIZE).fill(0));
  const first = { grid: null as Grid | null };
  search.count(1, first, rng);
  if (!first.grid) throw new Error('An empty grid always has a solution');
  return first.grid;
}
