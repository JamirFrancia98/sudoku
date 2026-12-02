import { ALL_CANDIDATES, PEERS, SIZE, UNITS, bit, boxOf, colOf, digitsOf, popcount, rowOf, type Grid } from './board';

/**
 * Difficulty tiers, by the hardest technique a person needs:
 *   1  singles only (naked and hidden)
 *   2  locked candidates, naked pairs, hidden pairs
 *   3  triples, X-Wing, Y-Wing
 *   4  none of the above is enough
 */
export type Tier = 1 | 2 | 3 | 4;

export interface Grade {
  tier: Tier;
  solved: boolean;
  techniques: string[];
}

export type SingleKind = 'naked' | 'row' | 'col' | 'box';

export interface Single {
  index: number;
  digit: number;
  kind: SingleKind;
}

const unitKind = (u: number): SingleKind => (u < 9 ? 'row' : u < 18 ? 'col' : 'box');

/** Pencil-mark board that applies human solving techniques. */
export class LogicBoard {
  readonly values: Grid;
  readonly cands: number[];

  constructor(grid: Grid) {
    this.values = grid.slice();
    this.cands = new Array<number>(SIZE).fill(0);
    for (let i = 0; i < SIZE; i++) {
      if (this.values[i]) continue;
      let used = 0;
      for (const p of PEERS[i]) if (this.values[p]) used |= bit(this.values[p]);
      this.cands[i] = ALL_CANDIDATES & ~used;
    }
  }

  get solved(): boolean {
    return this.values.every((v) => v !== 0);
  }

  place(i: number, d: number): void {
    this.values[i] = d;
    this.cands[i] = 0;
    for (const p of PEERS[i]) this.cands[p] &= ~bit(d);
  }

  private eliminate(i: number, mask: number): boolean {
    if (this.values[i] || !(this.cands[i] & mask)) return false;
    this.cands[i] &= ~mask;
    return true;
  }

  // ---- Tier 1 ---------------------------------------------------------

  /** Next cell that a single (naked or hidden) fills, without changing the board. */
  findSingle(): Single | null {
    for (let i = 0; i < SIZE; i++) {
      if (!this.values[i] && popcount(this.cands[i]) === 1) {
        return { index: i, digit: digitsOf(this.cands[i])[0], kind: 'naked' };
      }
    }
    for (let u = 0; u < UNITS.length; u++) {
      for (let d = 1; d <= 9; d++) {
        let spot = -1;
        let count = 0;
        for (const i of UNITS[u]) {
          if (this.values[i] === d) {
            count = -1;
            break;
          }
          if (this.cands[i] & bit(d)) {
            spot = i;
            count++;
          }
        }
        if (count === 1) return { index: spot, digit: d, kind: unitKind(u) };
      }
    }
    return null;
  }

  private singles(): boolean {
    const s = this.findSingle();
    if (!s) return false;
    this.place(s.index, s.digit);
    return true;
  }

  // ---- Tier 2 ---------------------------------------------------------

  /** Pointing and claiming: a digit confined to one line inside a box, or to one box inside a line. */
  private lockedCandidates(): boolean {
    let progress = false;
    for (let u = 0; u < 27; u++) {
      for (let d = 1; d <= 9; d++) {
        const spots = UNITS[u].filter((i) => this.cands[i] & bit(d));
        if (spots.length < 2) continue;
        const targets: (readonly number[])[] = [];
        if (u >= 18) {
          // Pointing: box -> row or column
          if (spots.every((i) => rowOf(i) === rowOf(spots[0]))) targets.push(UNITS[rowOf(spots[0])]);
          if (spots.every((i) => colOf(i) === colOf(spots[0]))) targets.push(UNITS[9 + colOf(spots[0])]);
        } else if (spots.every((i) => boxOf(i) === boxOf(spots[0]))) {
          // Claiming: row or column -> box
          targets.push(UNITS[18 + boxOf(spots[0])]);
        }
        for (const target of targets) {
          for (const i of target) if (!spots.includes(i) && this.eliminate(i, bit(d))) progress = true;
        }
        if (progress) return true;
      }
    }
    return false;
  }

  /** Naked subsets: n cells whose candidates together are exactly n digits. */
  private nakedSubset(n: number): boolean {
    for (const unit of UNITS) {
      const open = unit.filter((i) => !this.values[i] && popcount(this.cands[i]) <= n);
      for (const combo of combinations(open, n)) {
        const union = combo.reduce((m, i) => m | this.cands[i], 0);
        if (popcount(union) !== n) continue;
        let progress = false;
        for (const i of unit) if (!combo.includes(i) && this.eliminate(i, union)) progress = true;
        if (progress) return true;
      }
    }
    return false;
  }

  /** Hidden subsets: n digits that only fit in the same n cells of a unit. */
  private hiddenSubset(n: number): boolean {
    for (const unit of UNITS) {
      const places = new Map<number, number[]>();
      for (let d = 1; d <= 9; d++) {
        const spots = unit.filter((i) => this.cands[i] & bit(d));
        if (spots.length >= 2 && spots.length <= n) places.set(d, spots);
      }
      for (const digits of combinations([...places.keys()], n)) {
        const cells = new Set<number>();
        for (const d of digits) for (const i of places.get(d)!) cells.add(i);
        if (cells.size !== n) continue;
        const keep = digits.reduce((m, d) => m | bit(d), 0);
        let progress = false;
        for (const i of cells) if (this.eliminate(i, ALL_CANDIDATES & ~keep)) progress = true;
        if (progress) return true;
      }
    }
    return false;
  }

  // ---- Tier 3 ---------------------------------------------------------

  private xWing(): boolean {
    for (let d = 1; d <= 9; d++) {
      for (const byRow of [true, false]) {
        const lines: number[][] = [];
        for (let a = 0; a < 9; a++) {
          const spots: number[] = [];
          for (let b = 0; b < 9; b++) {
            const i = byRow ? a * 9 + b : b * 9 + a;
            if (this.cands[i] & bit(d)) spots.push(b);
          }
          lines.push(spots);
        }
        for (let a1 = 0; a1 < 9; a1++) {
          if (lines[a1].length !== 2) continue;
          for (let a2 = a1 + 1; a2 < 9; a2++) {
            if (lines[a2].length !== 2 || lines[a2][0] !== lines[a1][0] || lines[a2][1] !== lines[a1][1]) continue;
            let progress = false;
            for (const b of lines[a1]) {
              for (let a = 0; a < 9; a++) {
                if (a === a1 || a === a2) continue;
                const i = byRow ? a * 9 + b : b * 9 + a;
                if (this.eliminate(i, bit(d))) progress = true;
              }
            }
            if (progress) return true;
          }
        }
      }
    }
    return false;
  }

  private yWing(): boolean {
    const bivalue = (i: number) => !this.values[i] && popcount(this.cands[i]) === 2;
    for (let pivot = 0; pivot < SIZE; pivot++) {
      if (!bivalue(pivot)) continue;
      const [a, b] = digitsOf(this.cands[pivot]);
      const wings = PEERS[pivot].filter(bivalue);
      for (const w1 of wings) {
        if (!(this.cands[w1] & bit(a)) || this.cands[w1] & bit(b)) continue;
        const c = digitsOf(this.cands[w1] & ~bit(a))[0];
        for (const w2 of wings) {
          if (w2 === w1 || this.cands[w2] !== (bit(b) | bit(c))) continue;
          let progress = false;
          for (const i of PEERS[w1]) {
            if (i !== pivot && i !== w2 && PEERS[w2].includes(i) && this.eliminate(i, bit(c))) progress = true;
          }
          if (progress) return true;
        }
      }
    }
    return false;
  }

  // ---- Driver ---------------------------------------------------------

  /** Solves as far as the techniques allow, always falling back to the easiest one that works. */
  grade(): Grade {
    const used = new Set<string>();
    let tier: Tier = 1;
    const ladder: [Tier, string, () => boolean][] = [
      [2, 'Candidatos bloqueados', () => this.lockedCandidates()],
      [2, 'Pareja desnuda', () => this.nakedSubset(2)],
      [2, 'Pareja oculta', () => this.hiddenSubset(2)],
      [3, 'Trío desnudo', () => this.nakedSubset(3)],
      [3, 'Trío oculto', () => this.hiddenSubset(3)],
      [3, 'X-Wing', () => this.xWing()],
      [3, 'Y-Wing', () => this.yWing()],
    ];

    for (;;) {
      while (this.singles()) used.add('Candidato único');
      if (this.solved) return { tier, solved: true, techniques: [...used] };
      if (this.cands.some((m, i) => !this.values[i] && m === 0)) break; // contradiction
      const step = ladder.find(([, , apply]) => apply());
      if (!step) break;
      tier = Math.max(tier, step[0]) as Tier;
      used.add(step[1]);
    }
    return { tier: 4, solved: false, techniques: [...used] };
  }
}

export const gradePuzzle = (grid: Grid): Grade => new LogicBoard(grid).grade();

function* combinations<T>(items: readonly T[], k: number, start = 0, picked: T[] = []): Generator<T[]> {
  if (picked.length === k) {
    yield picked.slice();
    return;
  }
  for (let i = start; i < items.length; i++) {
    picked.push(items[i]);
    yield* combinations(items, k, i + 1, picked);
    picked.pop();
  }
}
