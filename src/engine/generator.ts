import { SIZE, countClues, type Grid } from './board';
import { gradePuzzle, type Tier } from './logic';
import { createRng, shuffle } from './random';
import { hasUniqueSolution, randomSolution } from './solver';

export type Level = 'basico' | 'intermedio' | 'pro';

export const LEVELS: readonly Level[] = ['basico', 'intermedio', 'pro'];

interface LevelRule {
  /** The final puzzle must need at least this tier... */
  minTier: Tier;
  /** ...and never more than this one. */
  maxTier: Tier;
  /** Stop removing digits at this many clues, once the puzzle is hard enough. */
  minClues: number;
}

export const LEVEL_RULES: Record<Level, LevelRule> = {
  basico: { minTier: 1, maxTier: 1, minClues: 36 },
  intermedio: { minTier: 2, maxTier: 2, minClues: 28 },
  pro: { minTier: 3, maxTier: 3, minClues: 22 },
};

export interface Puzzle {
  level: Level;
  seed: number;
  given: Grid;
  solution: Grid;
  tier: Tier;
  clues: number;
}

const MAX_ATTEMPTS = 60;
/** Never go below this many clues, whatever the level. */
const FLOOR_CLUES = 22;

/**
 * Builds a puzzle with exactly one solution for the given level.
 *
 * Digits are removed in symmetric pairs (like printed puzzles), then one by one if
 * the puzzle is still too easy. A removal is kept
 * only if the solution stays unique and the puzzle does not get harder than the
 * level allows; at the end the puzzle must also be hard enough for the level.
 * The seed makes the result reproducible.
 */
export function generatePuzzle(level: Level, seed: number): Puzzle {
  const rule = LEVEL_RULES[level];
  const rng = createRng(seed);
  let fallback: Puzzle | null = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const solution = randomSolution(rng);
    const given = solution.slice();
    const order = shuffle(
      Array.from({ length: 41 }, (_, i) => i),
      rng,
    );

    let tier: Tier = 1;
    const done = () => {
      const clues = countClues(given);
      return clues <= FLOOR_CLUES || (clues <= rule.minClues && tier >= rule.minTier);
    };
    /** Empties the cells if the puzzle stays unique and within the level; otherwise restores them. */
    const tryRemove = (cells: number[]) => {
      const keep = cells.map((c) => given[c]);
      if (keep.some((v) => v === 0)) return;
      for (const c of cells) given[c] = 0;
      const grade = hasUniqueSolution(given) ? gradePuzzle(given).tier : null;
      if (grade === null || grade > rule.maxTier) cells.forEach((c, k) => (given[c] = keep[k]));
      else tier = grade;
    };

    // First pass: symmetric pairs, like printed puzzles.
    for (const i of order) {
      if (done()) break;
      tryRemove(i === SIZE - 1 - i ? [i] : [i, SIZE - 1 - i]);
    }
    // Second pass: single cells, only while the puzzle is still too easy.
    if (tier < rule.minTier) {
      for (const i of shuffle(Array.from({ length: SIZE }, (_, k) => k), rng)) {
        if (done()) break;
        tryRemove([i]);
      }
    }

    const puzzle: Puzzle = { level, seed, given, solution, tier, clues: countClues(given) };
    if (tier >= rule.minTier && tier <= rule.maxTier) return puzzle;
    if (!fallback || tier > fallback.tier) fallback = puzzle;
  }

  // Practically unreachable; still a valid, unique puzzle if it happens.
  return fallback!;
}
