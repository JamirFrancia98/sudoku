import { describe, expect, it } from 'vitest';
import { PEERS, UNITS, fromString, isConsistent, toString } from './board';
import { generatePuzzle, LEVELS, LEVEL_RULES } from './generator';
import { LogicBoard, gradePuzzle } from './logic';
import { createRng } from './random';
import { countSolutions, randomSolution, solve } from './solver';

// The puzzle on the Wikipedia "Sudoku" page, with its solution.
const WIKI = fromString(
  '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
);
const WIKI_SOLUTION = fromString(
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
);

describe('board', () => {
  it('has 27 units of 9 cells and 20 peers per cell', () => {
    expect(UNITS).toHaveLength(27);
    expect(UNITS.every((u) => u.length === 9)).toBe(true);
    expect(PEERS.every((p) => p.length === 20)).toBe(true);
  });

  it('round-trips the text format', () => {
    expect(toString(WIKI)).toBe(
      '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
    );
  });
});

describe('solver', () => {
  it('solves a known puzzle', () => {
    expect(solve(WIKI)).toEqual(WIKI_SOLUTION);
    expect(countSolutions(WIKI)).toBe(1);
  });

  it('detects multiple and zero solutions', () => {
    expect(countSolutions(new Array(81).fill(0))).toBe(2);
    const broken = WIKI.slice();
    broken[2] = 5; // second 5 in the first row
    expect(countSolutions(broken)).toBe(0);
    expect(solve(broken)).toBeNull();
  });

  it('builds random complete grids that are valid', () => {
    const rng = createRng(42);
    for (let k = 0; k < 20; k++) {
      const grid = randomSolution(rng);
      expect(grid.every((v) => v >= 1 && v <= 9)).toBe(true);
      expect(isConsistent(grid)).toBe(true);
    }
  });
});

describe('logic grader', () => {
  it('solves an easy puzzle with singles only', () => {
    const board = new LogicBoard(WIKI);
    const grade = board.grade();
    expect(grade).toMatchObject({ tier: 1, solved: true });
    expect(board.values).toEqual(WIKI_SOLUTION);
  });

  it('suggests a single that matches the solution', () => {
    const single = new LogicBoard(WIKI).findSingle();
    expect(single).not.toBeNull();
    expect(WIKI_SOLUTION[single!.index]).toBe(single!.digit);
  });
});

describe('generator', () => {
  const expectedTier = { basico: 1, intermedio: 2, pro: 3 } as const;

  for (const level of LEVELS) {
    it(`makes unique ${level} puzzles of the right difficulty`, () => {
      for (let seed = 1; seed <= 15; seed++) {
        const p = generatePuzzle(level, seed * 104729);
        expect(countSolutions(p.given)).toBe(1);
        expect(p.given.every((v, i) => v === 0 || v === p.solution[i])).toBe(true);
        expect(isConsistent(p.solution)).toBe(true);
        expect(p.tier).toBe(expectedTier[level]);
        expect(p.clues).toBeGreaterThanOrEqual(22);
        if (level === 'basico') expect(p.clues).toBeGreaterThanOrEqual(LEVEL_RULES.basico.minClues - 1);

        const board = new LogicBoard(p.given);
        expect(board.grade().solved).toBe(true);
        expect(board.values).toEqual(p.solution);
      }
    }, 60_000); // CI runners are several times slower than a laptop
  }

  it('is reproducible from the seed', () => {
    expect(generatePuzzle('pro', 7)).toEqual(generatePuzzle('pro', 7));
    expect(gradePuzzle(generatePuzzle('intermedio', 7).given).tier).toBe(2);
  });
});
