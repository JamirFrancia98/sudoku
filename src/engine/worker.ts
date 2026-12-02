/// <reference lib="webworker" />
import { generatePuzzle, type Level } from './generator';

interface Request {
  id: number;
  level: Level;
  seed: number;
}

self.onmessage = (event: MessageEvent<Request>) => {
  const { id, level, seed } = event.data;
  self.postMessage({ id, puzzle: generatePuzzle(level, seed) });
};
