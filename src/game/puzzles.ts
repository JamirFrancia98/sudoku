import { generatePuzzle, type Level, type Puzzle } from '../engine/generator';
import { randomSeed } from '../engine/random';

/**
 * Hands out new puzzles. Generation runs in a Web Worker so the page never
 * freezes, and one puzzle per level is prepared ahead of time so "Nueva partida"
 * is instant. Falls back to the main thread if workers are unavailable.
 */
export class PuzzleSource {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, { level: Level; seed: number; resolve: (p: Puzzle) => void }>();
  private ready = new Map<Level, Promise<Puzzle>>();

  constructor() {
    try {
      this.worker = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<{ id: number; puzzle: Puzzle }>) => {
        this.pending.get(e.data.id)?.resolve(e.data.puzzle);
        this.pending.delete(e.data.id);
      };
      this.worker.onerror = () => this.fallBackToMainThread();
    } catch {
      this.worker = null;
    }
  }

  private fallBackToMainThread(): void {
    this.worker?.terminate();
    this.worker = null;
    for (const [id, job] of this.pending) {
      job.resolve(generatePuzzle(job.level, job.seed));
      this.pending.delete(id);
    }
  }

  private generate(level: Level): Promise<Puzzle> {
    const seed = randomSeed();
    if (!this.worker) return new Promise((resolve) => setTimeout(() => resolve(generatePuzzle(level, seed)), 0));
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending.set(id, { level, seed, resolve });
      this.worker!.postMessage({ id, level, seed });
    });
  }

  /** A fresh puzzle for the level (the prepared one if there is one). */
  take(level: Level): Promise<Puzzle> {
    const puzzle = this.ready.get(level) ?? this.generate(level);
    this.ready.delete(level);
    return puzzle;
  }

  /** Starts preparing the next puzzle for a level in the background. */
  prefetch(level: Level): void {
    if (!this.ready.has(level)) this.ready.set(level, this.generate(level));
  }
}
