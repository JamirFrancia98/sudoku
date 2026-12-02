/** A 9x9 grid stored row by row: 81 numbers, 0 = empty, 1-9 = digit. */
export type Grid = number[];

export const SIZE = 81;
export const ALL_CANDIDATES = 0b111111111;

export const rowOf = (i: number): number => Math.floor(i / 9);
export const colOf = (i: number): number => i % 9;
export const boxOf = (i: number): number => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);

/** The 27 units: 9 rows, 9 columns, 9 boxes. Each holds the 9 cell indices. */
export const UNITS: readonly (readonly number[])[] = (() => {
  const units: number[][] = [];
  for (let r = 0; r < 9; r++) units.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
  for (let c = 0; c < 9; c++) units.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
  for (let b = 0; b < 9; b++) {
    const r0 = Math.floor(b / 3) * 3;
    const c0 = (b % 3) * 3;
    units.push(Array.from({ length: 9 }, (_, k) => (r0 + Math.floor(k / 3)) * 9 + c0 + (k % 3)));
  }
  return units;
})();

/** For each cell, the 20 other cells that share its row, column or box. */
export const PEERS: readonly (readonly number[])[] = Array.from({ length: SIZE }, (_, i) => {
  const peers = new Set<number>();
  for (const unit of UNITS) if (unit.includes(i)) for (const j of unit) if (j !== i) peers.add(j);
  return [...peers];
});

export const bit = (digit: number): number => 1 << (digit - 1);

export function popcount(mask: number): number {
  let n = 0;
  while (mask) {
    mask &= mask - 1;
    n++;
  }
  return n;
}

/** Digits (1-9) contained in a candidate mask, ascending. */
export function digitsOf(mask: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (mask & bit(d)) out.push(d);
  return out;
}

/** True when no digit repeats in any row, column or box (empty cells ignored). */
export function isConsistent(grid: Grid): boolean {
  for (const unit of UNITS) {
    let seen = 0;
    for (const i of unit) {
      const v = grid[i];
      if (!v) continue;
      if (seen & bit(v)) return false;
      seen |= bit(v);
    }
  }
  return true;
}

export const countClues = (grid: Grid): number => grid.reduce((n, v) => n + (v ? 1 : 0), 0);

/** Compact text form: 81 chars, '.' for empty. Handy for tests and debugging. */
export const toString = (grid: Grid): string => grid.map((v) => (v ? String(v) : '.')).join('');
export const fromString = (s: string): Grid =>
  [...s.replace(/\s/g, '')].map((ch) => (ch >= '1' && ch <= '9' ? Number(ch) : 0));
