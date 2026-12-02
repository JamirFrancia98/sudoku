# Sudoku Estudio

A calm, accessible Sudoku with **real difficulty levels**, pencil marks, hints that explain themselves and automatic saving. Every puzzle is generated in the browser and has exactly one solution.

**▶ Play it: [jamirfrancia98.github.io/sudoku](https://jamirfrancia98.github.io/sudoku/)**

![Sudoku Estudio on desktop](docs/screenshot-desktop.png)

<img src="docs/screenshot-mobile.png" alt="Sudoku Estudio on a phone" width="260" align="right">

## Features

- **Three levels that are actually different.** Básico, Intermedio and Pro are graded by the techniques a person needs to solve them, not just by the number of clues.
- **One solution, always.** Each board has exactly one solution, so the game can tell right from wrong without ever rejecting a correct answer.
- **Hints that teach.** A hint fills the selected cell when it is empty or wrong; otherwise it finds the next cell you could fill by logic and explains why ("in this row, the 7 only fits here").
- **Notes, undo, erase and three mistakes per board.** After the third mistake the game ends and you can retry the same board.
- **Progress saved per level.** Switch between levels at any time; each board keeps its digits, notes, mistakes and time. Finished boards appear in a history carousel.
- **Keyboard first.** Arrow keys, 1–9, `N` for notes, `Backspace` to erase, `Ctrl/⌘ Z` to undo and `P` to pause.
- **Accessible.** The board is an ARIA grid with one tab stop, each cell announces its row, column and value, and results are announced to screen readers. Motion respects `prefers-reduced-motion`.
- **Fair timer.** It pauses when you switch tabs or leave the page.
- **Works on a phone.** The board and the number pad fit on one screen, even at 360 px wide.

<br clear="right">

## How the puzzles are made

All of the logic is plain TypeScript in [`src/engine`](src/engine), covered by unit tests.

1. **Solver** ([`solver.ts`](src/engine/solver.ts)): a backtracking search over row, column and box bitmasks that always branches on the cell with the fewest candidates. It counts solutions up to a limit, which makes "is this puzzle still unique?" a fast check.
2. **Grader** ([`logic.ts`](src/engine/logic.ts)): solves the puzzle the way a person would, always trying the easiest technique first, and records the hardest one it needed.

   | Tier | Techniques | Level |
   |---|---|---|
   | 1 | Naked and hidden singles | Básico |
   | 2 | Locked candidates (pointing and claiming), naked and hidden pairs | Intermedio |
   | 3 | Naked and hidden triples, X-Wing, Y-Wing | Pro |

3. **Generator** ([`generator.ts`](src/engine/generator.ts)): fills a random grid, then removes digits in symmetric pairs (like printed puzzles), and one at a time if the puzzle is still too easy. A removal is kept only if the solution stays unique and the puzzle doesn't get harder than its level allows. The result has to reach the level's tier, or the generator tries again.
4. **Web Worker** ([`worker.ts`](src/engine/worker.ts)): generation runs off the main thread, and the next puzzle for each level is prepared in advance, so "New game" is instant.

Typical numbers: Básico has 35–36 clues and generates in about 1 ms; Pro has 22–32 clues and takes about 40 ms on average.

Puzzles come from a seeded random generator, so any board can be reproduced from its seed.

## Tech stack

- **TypeScript** with no UI framework: a small state module and direct DOM updates. The board updates in place instead of re-rendering, so focus is never lost.
- **Vite** for development and the production build (about 12 kB of gzipped JavaScript).
- **Tailwind CSS 4**, with the design tokens from the *Sudoku Estudio* design system in [`style.css`](src/style.css) and the full spec in [`docs/design-system.md`](docs/design-system.md).
- **Vitest** for the engine and game-state tests.
- **GitHub Actions**: type checks, runs the tests, builds and deploys to GitHub Pages on every push to `main`.
- **Self-hosted fonts** (Newsreader, Work Sans, Fira Code via Fontsource) and **Material Symbols inlined as SVG**, so no requests go to third-party servers.

## Project structure

```
src/
├── engine/          Sudoku logic, no DOM
│   ├── board.ts       grid helpers, units and peers
│   ├── solver.ts      bitmask backtracking and solution counting
│   ├── logic.ts       human-style grader and hint finder
│   ├── generator.ts   unique puzzles per level
│   ├── random.ts      seeded PRNG
│   └── worker.ts      runs the generator off the main thread
├── game/            game rules and saved state, no DOM
│   ├── game.ts        moves, notes, undo, hints, mistakes, win and loss
│   ├── store.ts       localStorage persistence with validation
│   └── puzzles.ts     worker client with one prepared puzzle per level
├── ui/              formatting and icons
├── main.ts          wires the state to the page
└── style.css        design tokens and board styles
```

## Run it locally

Requires Node.js 22 or later.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # type check and production build in dist/
```

## Credits

Design system and layout: *Sudoku Estudio*, created with Google Stitch. Fonts: Newsreader, Work Sans and Fira Code (SIL Open Font License). Icons: Material Symbols (Apache License 2.0).

## License

[MIT](LICENSE) © Jamir Francia
