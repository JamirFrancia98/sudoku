import './style.css';
import { PEERS, SIZE, bit, colOf, rowOf } from './engine/board';
import { LEVELS, type Level } from './engine/generator';
import {
  MAX_MISTAKES,
  applyHint,
  enterDigit,
  erase,
  findHint,
  hasProgress,
  isLocked,
  isWrong,
  newGame,
  progress,
  remainingByDigit,
  restart,
  undo,
  type Game,
  type Hint,
  type Outcome,
} from './game/game';
import { PuzzleSource } from './game/puzzles';
import { loadState, recordWin, saveState, type HistoryFilter } from './game/store';
import { LEVEL_LABEL, formatTime, plural, relativeDay } from './ui/format';
import { hydrateIcons, setIcon } from './ui/icons';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

const state = loadState();
const puzzles = new PuzzleSource();
const loading = new Set<Level>();
let paused = false;
let lastWinWasRecord = false;
let popIndex = -1;
let saveOk = true;

const activeGame = (): Game | null => state.games[state.activeLevel];
const isPlaying = (g: Game | null): g is Game =>
  !!g && g.status === 'playing' && !paused && !loading.has(state.activeLevel);

// ---------------------------------------------------------------------------
// Persistence and messages

function persist(): void {
  saveOk = saveState(state);
  renderSaveBadge();
}

function say(text: string): void {
  $('message').textContent = text;
}

function announce(text: string): void {
  const el = $('announcer');
  el.textContent = '';
  requestAnimationFrame(() => (el.textContent = text));
}

// ---------------------------------------------------------------------------
// Board

const boardEl = $('board');
const cells: HTMLDivElement[] = [];
for (let r = 0; r < 9; r++) {
  const row = document.createElement('div');
  row.className = 'board-row';
  row.setAttribute('role', 'row');
  for (let c = 0; c < 9; c++) {
    const i = r * 9 + c;
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.setAttribute('role', 'gridcell');
    cell.tabIndex = -1;
    cell.dataset.row = String(r);
    cell.dataset.col = String(c);
    cell.addEventListener('click', () => select(i, true));
    row.append(cell);
    cells.push(cell);
  }
  boardEl.append(row);
}

function cellLabel(g: Game, i: number): string {
  const where = `Fila ${rowOf(i) + 1}, columna ${colOf(i) + 1}`;
  const v = g.board[i];
  if (g.given[i]) return `${where}: ${v}, fijo`;
  if (g.hinted.includes(i)) return `${where}: ${v}, pista`;
  if (v) return `${where}: ${v}${isWrong(g, i) ? ', incorrecto' : ''}`;
  const notes = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => g.notes[i] & bit(d));
  return notes.length ? `${where}: vacía, notas ${notes.join(', ')}` : `${where}: vacía`;
}

function renderBoard(): void {
  const g = activeGame();
  const sel = state.selected;
  const selValue = g ? g.board[sel] : 0;
  const peers = new Set(PEERS[sel]);

  cells.forEach((cell, i) => {
    let content = '';
    const classes = ['cell'];
    if (g) {
      const v = g.board[i];
      if (v) content = `<span class="digit">${v}</span>`;
      else if (g.notes[i]) {
        content = '<span class="notes" aria-hidden="true">';
        for (let d = 1; d <= 9; d++) content += `<span>${g.notes[i] & bit(d) ? d : ''}</span>`;
        content += '</span>';
      }
      if (g.given[i]) classes.push('is-given');
      else if (g.hinted.includes(i)) classes.push('is-hinted');
      if (isWrong(g, i)) classes.push('is-wrong');
      if (i === sel) classes.push('is-selected');
      else if (selValue && v === selValue) classes.push('is-same');
      else if (peers.has(i)) classes.push('is-peer');
      if (i === popIndex) classes.push('is-pop');
      cell.setAttribute('aria-label', cellLabel(g, i));
      cell.setAttribute('aria-readonly', String(isLocked(g, i)));
    }
    if (cell.dataset.content !== content) {
      cell.innerHTML = content;
      cell.dataset.content = content;
    }
    cell.className = classes.join(' ');
    cell.tabIndex = i === sel ? 0 : -1;
    cell.setAttribute('aria-selected', String(i === sel));
  });
  popIndex = -1;
}

function select(i: number, focus: boolean): void {
  state.selected = Math.max(0, Math.min(SIZE - 1, i));
  renderBoard();
  if (focus) cells[state.selected].focus({ preventScroll: true });
}

function move(dr: number, dc: number): void {
  const r = Math.max(0, Math.min(8, rowOf(state.selected) + dr));
  const c = Math.max(0, Math.min(8, colOf(state.selected) + dc));
  select(r * 9 + c, true);
}

// ---------------------------------------------------------------------------
// Number pad

const numpadEl = $('numpad');
const numpadButtons: HTMLButtonElement[] = [];
for (let d = 1; d <= 9; d++) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'flex flex-col items-center justify-center rounded-base border border-outline-variant bg-surface-container-lowest py-gutter-xs transition-colors duration-120 hover:border-primary hover:bg-success-container disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface-container disabled:opacity-50 lg:py-gutter-sm';
  btn.innerHTML = `<span class="font-mono text-mono-md leading-none tabular-nums sm:text-mono-lg">${d}</span><span class="font-mono text-label-sm tabular-nums text-on-surface-variant" data-left></span>`;
  btn.addEventListener('click', () => input(d));
  numpadEl.append(btn);
  numpadButtons.push(btn);
}

function renderNumpad(): void {
  const g = activeGame();
  const left = g ? remainingByDigit(g) : new Array(10).fill(9);
  numpadButtons.forEach((btn, k) => {
    const d = k + 1;
    const done = left[d] === 0;
    btn.disabled = done || !g || g.status !== 'playing';
    btn.querySelector('[data-left]')!.textContent = done ? '✓' : String(left[d]);
    btn.setAttribute('aria-label', done ? `${d}, completo` : `${d}, quedan ${left[d]}`);
  });
}

// ---------------------------------------------------------------------------
// Header, level cards, status bar and tools

function renderTabs(): void {
  document.querySelectorAll<HTMLButtonElement>('.level-tab').forEach((tab) => {
    const active = tab.dataset.level === state.activeLevel;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    tab.classList.toggle('bg-primary', active);
    tab.classList.toggle('text-on-primary', active);
    tab.classList.toggle('text-on-surface-variant', !active);
    tab.classList.toggle('hover:bg-surface-container-high', !active);
  });
}

function renderCards(): void {
  for (const level of LEVELS) {
    const card = document.querySelector<HTMLButtonElement>(`[data-level-card="${level}"]`)!;
    const g = state.games[level];
    const { wins, best } = state.stats[level];
    const active = level === state.activeLevel;
    const pct = !g ? 0 : g.status === 'won' ? 100 : progress(g);
    const status = !g ? 'Sin empezar' : g.status === 'won' ? 'Completado' : g.status === 'lost' ? 'Terminado' : `${pct}%`;
    const winsText = plural(wins, 'ganada', 'ganadas');

    card.classList.toggle('bg-success-container', active);
    card.classList.toggle('border-primary', active);
    card.classList.toggle('text-on-success-container', active);
    card.classList.toggle('bg-surface-container-lowest', !active);
    card.classList.toggle('border-outline-variant', !active);
    card.classList.toggle('hover:border-primary', !active);
    card.setAttribute('aria-pressed', String(active));
    card.setAttribute('aria-label', `${LEVEL_LABEL[level]}: ${status}, ${winsText}, mejor tiempo ${formatTime(best)}`);
    card.innerHTML = `
      <span class="flex w-full flex-wrap items-center justify-between gap-x-gutter-xs" aria-hidden="true">
        <span class="text-title-md">${LEVEL_LABEL[level]}</span>
        <span class="font-mono text-mono-sm tabular-nums ${active ? '' : 'text-on-surface-variant'}">${g && g.status === 'playing' ? `${pct}%` : status}</span>
      </span>
      <span class="block h-1.5 w-full overflow-hidden rounded-full ${active ? 'bg-surface-container-lowest' : 'bg-surface-container-high'}" aria-hidden="true">
        <span class="block h-full rounded-full ${level === 'pro' ? 'bg-accent' : 'bg-primary'}" style="width:${pct}%"></span>
      </span>
      <span class="flex w-full flex-wrap items-center justify-between gap-x-gutter-xs text-body-sm ${active ? '' : 'text-on-surface-variant'}" aria-hidden="true">
        <span>${winsText}</span>
        <span class="hidden font-mono text-mono-sm tabular-nums sm:inline">Mejor ${formatTime(best)}</span>
      </span>`;
  }
}

function renderStatus(): void {
  const g = activeGame();
  const level = state.activeLevel;
  const isLoading = loading.has(level);

  $('level-label').textContent = LEVEL_LABEL[level];
  const mistakes = g?.mistakes ?? 0;
  const badge = $('mistakes-badge');
  badge.textContent = `${mistakes} / ${MAX_MISTAKES} errores`;
  badge.className = `inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-gutter-sm py-gutter-xs text-label-sm tabular-nums ${
    mistakes ? 'border-transparent bg-error-container text-on-error-container' : 'border-outline-variant bg-surface-container text-on-surface-variant'
  }`;
  $('timer').textContent = formatTime(g?.elapsed ?? 0);

  const canPause = !!g && g.status === 'playing' && !isLoading;
  const pauseBtn = $<HTMLButtonElement>('pause-btn');
  pauseBtn.disabled = !canPause;
  pauseBtn.setAttribute('aria-label', paused ? 'Reanudar' : 'Pausar');
  setIcon($('pause-icon'), paused ? 'play_arrow' : 'pause');

  $('loading-text').textContent = `Preparando un tablero ${LEVEL_LABEL[level]}…`;
  $('overlay-loading').hidden = !isLoading;
  $('overlay-pause').hidden = isLoading || !paused || !g || g.status !== 'playing';
  $('overlay-won').hidden = isLoading || g?.status !== 'won';
  $('overlay-lost').hidden = isLoading || g?.status !== 'lost';
  if (g?.status === 'won') {
    const errors = g.mistakes ? ` con ${plural(g.mistakes, 'error', 'errores')}` : ' sin errores';
    $('won-text').textContent = `Has resuelto el nivel ${LEVEL_LABEL[level]} en ${formatTime(g.elapsed)}${errors}.`;
    $('won-record').hidden = !lastWinWasRecord;
  }

  const playing = isPlaying(g);
  const notesBtn = $<HTMLButtonElement>('notes-btn');
  notesBtn.setAttribute('aria-pressed', String(state.notesMode));
  notesBtn.className = `tool-btn flex flex-col items-center justify-center gap-gutter-xs rounded-base border p-gutter-sm transition-colors duration-120 ${
    state.notesMode ? 'border-primary bg-success-container text-on-success-container' : 'border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low'
  }`;
  const pill = $('notes-pill');
  pill.textContent = state.notesMode ? 'ON' : 'OFF';
  pill.className = `rounded-full px-gutter-xs text-label-sm ${state.notesMode ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant'}`;

  $('hints-pill').textContent = String(g?.hintsLeft ?? 0);
  $<HTMLButtonElement>('hint-btn').disabled = !playing || !g || g.hintsLeft === 0;
  $<HTMLButtonElement>('undo-btn').disabled = !playing || !g || g.history.length === 0;
  $<HTMLButtonElement>('erase-btn').disabled = !playing;
  $<HTMLButtonElement>('restart-btn').disabled = !g || isLoading;
  $<HTMLButtonElement>('new-btn').disabled = isLoading;
}

function renderSaveBadge(): void {
  const badge = $('save-badge');
  $('save-text').textContent = saveOk ? 'Guardado' : 'Sin guardar';
  badge.title = saveOk ? 'Tu avance se guarda en este navegador.' : 'Este navegador no permite guardar el avance.';
  badge.classList.toggle('bg-success-container', saveOk);
  badge.classList.toggle('text-on-success-container', saveOk);
  badge.classList.toggle('bg-error-container', !saveOk);
  badge.classList.toggle('text-on-error-container', !saveOk);
  $('save-dot').className = `size-2 rounded-full ${saveOk ? 'bg-success' : 'bg-error'}`;
}

// ---------------------------------------------------------------------------
// History of completed puzzles

function renderHistory(): void {
  document.querySelectorAll<HTMLButtonElement>('.history-filter').forEach((btn) => {
    const active = btn.dataset.filter === state.historyFilter;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('bg-primary', active);
    btn.classList.toggle('text-on-primary', active);
    btn.classList.toggle('text-on-surface-variant', !active);
  });

  const items = state.completed.filter((e) => state.historyFilter === 'todos' || e.level === state.historyFilter);
  $('history-count').textContent = plural(items.length, 'completado', 'completados');
  const list = $('history');

  if (!items.length) {
    const where = state.historyFilter === 'todos' ? '' : ` en ${LEVEL_LABEL[state.historyFilter]}`;
    list.innerHTML = `<p class="w-full rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center text-body-md text-on-surface-variant">Aún no has completado ningún sudoku${where}. Cuando ganes uno, aparecerá aquí.</p>`;
    return;
  }

  const pill: Record<Level, string> = {
    basico: 'bg-success-container text-on-success-container',
    intermedio: 'border border-outline-variant bg-surface-container',
    pro: 'bg-secondary-container text-on-secondary-container',
  };
  list.innerHTML = items
    .map((e) => {
      const day = relativeDay(e.finishedAt);
      const errors = plural(e.mistakes, 'error', 'errores');
      const mini = e.solution.map((v, i) => `<span class="${e.given[i] ? 'is-given' : ''}">${v}</span>`).join('');
      return `
        <article class="flex w-44 shrink-0 snap-start flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md sm:w-52" aria-label="${LEVEL_LABEL[e.level]}, ${day}, ${formatTime(e.seconds)}, ${errors}">
          <header class="flex items-center justify-between gap-gutter-xs" aria-hidden="true">
            <span class="rounded-full px-gutter-sm py-gutter-xs text-label-sm ${pill[e.level]}">${LEVEL_LABEL[e.level]}</span>
            <span class="text-body-sm text-on-surface-variant">${day}</span>
          </header>
          <div class="mini-board overflow-hidden rounded-sm border border-on-surface bg-surface" aria-hidden="true">${mini}</div>
          <footer class="flex items-center justify-between gap-gutter-xs border-t border-outline-variant pt-gutter-xs" aria-hidden="true">
            <span class="font-mono text-mono-sm tabular-nums text-primary">${formatTime(e.seconds)}</span>
            <span class="text-body-sm tabular-nums text-on-surface-variant">${errors}</span>
          </footer>
        </article>`;
    })
    .join('');
}

function render(): void {
  renderTabs();
  renderCards();
  renderStatus();
  renderBoard();
  renderNumpad();
  renderHistory();
  renderSaveBadge();
}

// ---------------------------------------------------------------------------
// Game actions

function afterMove(outcome: Outcome, g: Game, digit: number): void {
  switch (outcome) {
    case 'ignored':
      if (g.given[state.selected] || g.hinted.includes(state.selected)) say('Esta casilla no se puede cambiar.');
      return;
    case 'note':
      say('');
      break;
    case 'placed':
      popIndex = state.selected;
      say('');
      announce(`${digit}, correcto`);
      break;
    case 'mistake':
      say(`Ese número no va ahí. Errores: ${g.mistakes} de ${MAX_MISTAKES}.`);
      announce(`${digit}, incorrecto. ${g.mistakes} de ${MAX_MISTAKES} errores`);
      break;
    case 'lost':
      say('');
      announce('Partida terminada: has llegado a 3 errores.');
      break;
    case 'won':
      popIndex = state.selected;
      win(g);
      break;
  }
  persist();
  render();
}

function win(g: Game): void {
  lastWinWasRecord = recordWin(state, g);
  say('');
  announce(`¡Tablero completado en ${formatTime(g.elapsed)}!`);
  puzzles.prefetch(g.level);
}

function input(digit: number): void {
  const g = activeGame();
  if (!isPlaying(g)) return;
  afterMove(enterDigit(g, state.selected, digit, state.notesMode), g, digit);
}

function eraseSelected(): void {
  const g = activeGame();
  if (!isPlaying(g)) return;
  if (erase(g, state.selected)) {
    say('');
    persist();
    render();
  } else if (isLocked(g, state.selected)) {
    say('Esta casilla no se puede cambiar.');
  }
}

function undoLast(): void {
  const g = activeGame();
  if (!isPlaying(g)) return;
  const index = undo(g);
  if (index === null) {
    say('No hay nada que deshacer.');
    return;
  }
  say('');
  state.selected = index;
  persist();
  render();
}

const HINT_TEXT: Record<Hint['reason'], (d: number) => string> = {
  selected: (d) => `Pista: aquí va un ${d}.`,
  next: (d) => `Pista: aquí va un ${d}.`,
  naked: (d) => `Pista: el ${d} es el único número posible en esta casilla.`,
  row: (d) => `Pista: en esta fila, el ${d} solo cabe aquí.`,
  col: (d) => `Pista: en esta columna, el ${d} solo cabe aquí.`,
  box: (d) => `Pista: en este bloque, el ${d} solo cabe aquí.`,
};

function useHint(): void {
  const g = activeGame();
  if (!isPlaying(g)) return;
  if (g.hintsLeft === 0) {
    say('Ya usaste las 3 pistas de este tablero.');
    return;
  }
  const hint = findHint(g, state.selected);
  if (!hint) return;
  const outcome = applyHint(g, hint);
  state.selected = hint.index;
  popIndex = hint.index;
  say(HINT_TEXT[hint.reason](hint.digit));
  announce(`${HINT_TEXT[hint.reason](hint.digit)} Fila ${rowOf(hint.index) + 1}, columna ${colOf(hint.index) + 1}.`);
  if (outcome === 'won') win(g);
  persist();
  render();
  cells[hint.index].focus({ preventScroll: true });
}

function toggleNotes(): void {
  state.notesMode = !state.notesMode;
  persist();
  renderStatus();
}

function togglePause(): void {
  const g = activeGame();
  if (!g || g.status !== 'playing' || loading.has(state.activeLevel)) return;
  paused = !paused;
  persist();
  renderStatus();
  if (!paused) cells[state.selected].focus({ preventScroll: true });
}

async function confirmAction(title: string, text: string, ok: string): Promise<boolean> {
  const dialog = $<HTMLDialogElement>('confirm-dialog');
  if (typeof dialog.showModal !== 'function') return window.confirm(`${title}\n\n${text}`);
  $('confirm-title').textContent = title;
  $('confirm-text').textContent = text;
  $('confirm-ok').textContent = ok;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true }));
}

async function startNewGame(level: Level, ask: boolean): Promise<void> {
  if (loading.has(level)) return;
  const current = state.games[level];
  if (ask && current && hasProgress(current)) {
    const ok = await confirmAction(
      '¿Empezar una partida nueva?',
      `Perderás el avance de este tablero de nivel ${LEVEL_LABEL[level]}.`,
      'Nueva partida',
    );
    if (!ok) return;
  }
  loading.add(level);
  say('');
  render();
  const puzzle = await puzzles.take(level);
  loading.delete(level);
  state.games[level] = newGame(puzzle);
  if (level === state.activeLevel) {
    paused = false;
    state.selected = 40;
  }
  puzzles.prefetch(level);
  persist();
  render();
}

async function restartBoard(): Promise<void> {
  const g = activeGame();
  if (!g) return;
  if (hasProgress(g)) {
    const ok = await confirmAction(
      '¿Reiniciar el tablero?',
      'Se borrarán tus números, notas, errores y tiempo de este tablero.',
      'Reiniciar',
    );
    if (!ok) return;
  }
  restart(g);
  paused = false;
  say('');
  persist();
  render();
}

function switchLevel(level: Level): void {
  if (level === state.activeLevel) return;
  state.activeLevel = level;
  paused = false;
  say('');
  if (!state.games[level]) void startNewGame(level, false);
  persist();
  render();
}

// ---------------------------------------------------------------------------
// Events

document.querySelectorAll<HTMLButtonElement>('.level-tab').forEach((tab) => {
  tab.addEventListener('click', () => switchLevel(tab.dataset.level as Level));
});
$('level-tabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  const next = LEVELS[(LEVELS.indexOf(state.activeLevel) + (e.key === 'ArrowRight' ? 1 : 2)) % 3];
  switchLevel(next);
  document.querySelector<HTMLButtonElement>(`.level-tab[data-level="${next}"]`)!.focus();
});
document.querySelectorAll<HTMLButtonElement>('.level-card').forEach((card) => {
  card.addEventListener('click', () => switchLevel(card.dataset.levelCard as Level));
});

$('undo-btn').addEventListener('click', undoLast);
$('erase-btn').addEventListener('click', eraseSelected);
$('notes-btn').addEventListener('click', toggleNotes);
$('hint-btn').addEventListener('click', useHint);
$('pause-btn').addEventListener('click', togglePause);
$('resume-btn').addEventListener('click', togglePause);
$('new-btn').addEventListener('click', () => void startNewGame(state.activeLevel, true));
$('restart-btn').addEventListener('click', () => void restartBoard());
$('won-new-btn').addEventListener('click', () => void startNewGame(state.activeLevel, false));
$('lost-new-btn').addEventListener('click', () => void startNewGame(state.activeLevel, false));
$('lost-retry-btn').addEventListener('click', () => {
  const g = activeGame();
  if (!g) return;
  restart(g);
  persist();
  render();
  cells[state.selected].focus({ preventScroll: true });
});

document.querySelectorAll<HTMLButtonElement>('.history-filter').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.historyFilter = btn.dataset.filter as HistoryFilter;
    persist();
    renderHistory();
  });
});
$('history-prev').addEventListener('click', () => $('history').scrollBy({ left: -240, behavior: 'smooth' }));
$('history-next').addEventListener('click', () => $('history').scrollBy({ left: 240, behavior: 'smooth' }));

document.addEventListener('keydown', (e) => {
  if ($<HTMLDialogElement>('confirm-dialog').open || e.altKey) return;
  const key = e.key;
  if ((e.ctrlKey || e.metaKey) && key.toLowerCase() === 'z') {
    e.preventDefault();
    undoLast();
    return;
  }
  if (e.ctrlKey || e.metaKey) return;

  const target = e.target as HTMLElement;
  const onBoard = target === document.body || boardEl.contains(target);

  if (/^[1-9]$/.test(key)) {
    input(Number(key));
  } else if ((key === 'Backspace' || key === 'Delete' || key === '0') && onBoard) {
    e.preventDefault();
    eraseSelected();
  } else if (key === 'n' || key === 'N') {
    toggleNotes();
  } else if (key === 'p' || key === 'P') {
    togglePause();
  } else if (onBoard && key.startsWith('Arrow')) {
    e.preventDefault();
    const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[key] ?? [0, 0];
    move(dr, dc);
  } else if (onBoard && (key === 'Home' || key === 'End')) {
    e.preventDefault();
    select(rowOf(state.selected) * 9 + (key === 'Home' ? 0 : 8), true);
  }
});

// Leaving the tab pauses the game; nothing is lost if the browser closes it.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  const g = activeGame();
  if (g && g.status === 'playing' && g.elapsed > 0) paused = true;
  persist();
  renderStatus();
});
window.addEventListener('pagehide', persist);

setInterval(() => {
  const g = activeGame();
  if (!isPlaying(g) || document.visibilityState !== 'visible') return;
  g.elapsed += 1;
  $('timer').textContent = formatTime(g.elapsed);
  if (g.elapsed % 10 === 0) persist();
}, 1000);

// ---------------------------------------------------------------------------
// Start

hydrateIcons();
const resumed = activeGame();
if (resumed && resumed.status === 'playing' && resumed.elapsed > 0) paused = true;
render();
if (!resumed) void startNewGame(state.activeLevel, false);
else puzzles.prefetch(state.activeLevel);
