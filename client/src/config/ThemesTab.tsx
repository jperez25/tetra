import { useEffect, useRef, useState } from 'react';
import { createGame, emptyBoard, PIECE_KINDS, type Board, pieceCells, pieceShapes, type GameState, type PieceKind } from '../../../core/src';
import { Effects } from '../fx';
import { draw, drawBoard, stone, VIEW_WIDTH, viewHeight, type Look } from '../render';
import type { Session } from '../session';
import type { Settings } from '../settings';
import type { Material } from '../sprites';
import { CLEAR_THEMES, GRID_THEMES, PIECE_THEMES, type ClearTheme } from '../themes';
import './ThemesTab.css';

/** The previews are drawn at this size, then scaled by CSS to fit. */
const CELL = 20;
const MARGIN = 6;
const COLS = 10;
const ROWS = 18;
const WIDTH = COLS * CELL + MARGIN * 2;
const HEIGHT = ROWS * CELL + MARGIN * 2;

/** Every piece and a run of junk, two to a row. */
function drawPieces(ctx: CanvasRenderingContext2D, look: Look) {
  const materials: Material[] = [...PIECE_KINDS, 'junk'];
  materials.forEach((material, i) => {
    const cells = material === 'junk'
      ? [0, 1, 2, 3].map((x) => [x, 0] as const)
      : pieceCells({ kind: material, pearl: -1, rotation: 0, x: 0, y: 0 });
    const xs = cells.map(([x]) => x);
    const ys = cells.map(([, y]) => y);
    const centerX = (WIDTH / 4) * (i % 2 ? 3 : 1);
    const centerY = (HEIGHT / 4) * (Math.floor(i / 2) + 0.5);
    const left = centerX - ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * CELL;
    const top = centerY - ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * CELL;
    const shapes = material === 'junk' ? [] : pieceShapes({ kind: material, pearl: -1, rotation: 0, x: 0, y: 0 });
    cells.forEach(([x, y], n) => stone(ctx, look, left + x * CELL, top + y * CELL, CELL, material, false, shapes[n]));
  });
}

/** The bottom rows of the sample board; `#` is junk. */
const STACK = [
  '....T.....',
  '...TTT..I.',
  'L.......I.',
  'L..OO.SSI.',
  'LL.OOSSZIJ',
  '####.#####',
  '##.#######',
];

/** Joins touching cells of one colour, so the sample shows whole pieces. */
function joinSample(board: Board) {
  const same = (x: number, y: number, kind: string) => board[y]?.[x]?.kind === kind;
  const headed = new Set<string>();
  board.forEach((row, y) => row.forEach((cell, x) => {
    if (!cell || cell.kind === 'junk') return;
    const links = (same(x, y - 1, cell.kind) ? 1 : 0) | (same(x + 1, y, cell.kind) ? 2 : 0)
      | (same(x, y + 1, cell.kind) ? 4 : 0) | (same(x - 1, y, cell.kind) ? 8 : 0);
    const head = !headed.has(cell.kind) && [0, 1, 2, 4, 8].includes(links);
    if (head) headed.add(cell.kind);
    row[x] = { ...cell, body: { id: PIECE_KINDS.indexOf(cell.kind), links, head } };
  }));
}

/** A board with a stack and one piece on its way down. */
function sampleBoard() {
  const board = emptyBoard(COLS, ROWS);
  STACK.forEach((line, row) => {
    [...line].forEach((c, x) => {
      if (c !== '.') board[ROWS - STACK.length + row]![x] = { kind: c === '#' ? 'junk' : (c as PieceKind), pearl: false };
    });
  });
  joinSample(board);
  // A piece on its way down, above the stack.
  const falling = { kind: 'J', pearl: -1, rotation: 1, x: 4, y: 3 } as const;
  const shapes = pieceShapes(falling);
  pieceCells(falling).forEach(([x, y], i) => { board[y]![x] = { kind: 'J', pearl: false, body: { id: 99, ...shapes[i]! } }; });
  return board;
}

/** A still board, drawn by the game's own board code. */
function drawSample(ctx: CanvasRenderingContext2D, look: Look) {
  const board = sampleBoard();
  // Not 'playing', so no falling piece or ghost is added.
  const state = {
    rules: { width: COLS, height: ROWS, hiddenRows: 0 },
    board,
    status: 'over',
    pendingJunk: [],
  } as unknown as GameState;
  drawBoard(ctx, state, new Effects(true), 0, MARGIN, MARGIN, CELL, look);
}

/** The Friendly and Retro grids change the whole screen, so preview all of it. */
function drawScreen(ctx: CanvasRenderingContext2D, look: Look) {
  const game = createGame({ seed: 7 });
  const board = emptyBoard(game.rules.width, game.board.length);
  sampleBoard().forEach((row, y) => { board[board.length - ROWS + y] = row; });
  const session = { state: { ...game, board, status: 'over', score: 1443 }, opponent: null, countdownMs: 0 };
  const still = new Effects(true);
  draw(ctx, session as unknown as Session, still, still, 0, [['LEVEL', '1'], ['ROWS', '6']], look);
}

/** How long one run of the clearing animation preview lasts, including the pause. */
const DEMO_MS = 1800;
/** How long the full rows show before Void deletes them. */
const VOID_HOLD_MS = 900;

/** Clears the bottom two rows of a sample board, over and over. */
function playClear(ctx: CanvasRenderingContext2D, look: Look, style: ClearTheme, reduced: boolean) {
  const before = sampleBoard();
  const full = before.slice(-2).map((row) => row.map((cell) => cell ?? { kind: 'junk' as const, pearl: false }));
  const after = [...emptyBoard(COLS, 2), ...before.slice(0, -2)];
  // Void has no animation to show the full rows, so the preview holds them first.
  const filled = [...before.slice(0, -2), ...full];
  const state = { rules: { width: COLS, height: ROWS, hiddenRows: 0 }, board: after, status: 'over', pendingJunk: [] };
  let fx = new Effects(reduced, Math.random, style);
  let started = -Infinity;
  let frame = 0;
  let due = false;
  const loop = (now: number) => {
    if (now - started >= DEMO_MS) {
      started = now;
      fx = new Effects(reduced, Math.random, style);
      due = true;
    }
    const holding = style === 'void' && now - started < VOID_HOLD_MS;
    if (due && !holding) {
      due = false;
      fx.handle([{ type: 'clear', rows: [ROWS - 2, ROWS - 1], cells: full, chain: 0, pearls: 0, tspin: false }], ROWS, now);
    }
    state.board = holding ? filled : after;
    fx.prune(now);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBoard(ctx, state as unknown as GameState, fx, now, MARGIN, MARGIN, CELL, look);
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(frame);
}

type Section = 'pieces' | 'grid' | 'clear';

export function ThemesTab({ settings, update }: { settings: Settings; update: (next: Settings) => void }) {
  // Nothing is shown until something is picked from a list.
  const [shown, setShown] = useState<Section | null>(null);
  const [open, setOpen] = useState<Record<Section, boolean>>({ pieces: true, grid: false, clear: false });
  const canvas = useRef<HTMLCanvasElement>(null);
  const { pieceTheme, gridTheme, clearTheme, reducedEffects } = settings;

  useEffect(() => {
    const element = canvas.current;
    if (!element || !shown) return;
    const look = { pieces: pieceTheme, grid: gridTheme };
    const screen = shown === 'grid' && (gridTheme === 'friendly' || gridTheme === 'retro');
    const width = screen ? VIEW_WIDTH : WIDTH;
    const height = screen ? viewHeight(gridTheme) : HEIGHT;
    const scale = window.devicePixelRatio || 1;
    element.width = width * scale;
    element.height = height * scale;
    const ctx = element.getContext('2d')!;
    ctx.scale(scale, scale);
    if (shown === 'clear') return playClear(ctx, look, clearTheme, reducedEffects);
    (shown === 'pieces' ? drawPieces : screen ? drawScreen : drawSample)(ctx, look);
  }, [shown, pieceTheme, gridTheme, clearTheme, reducedEffects]);

  const list = <T extends string>(
    section: Section, title: string, themes: readonly { id: T; name: string }[], active: T, pick: (id: T) => void,
  ) => (
    <section>
      <h2>
        <button className="theme-header" aria-expanded={open[section]} onClick={(e) => {
          const header = e.currentTarget.closest('section')!;
          // Only one list is open at a time.
          setOpen({ pieces: false, grid: false, clear: false, [section]: !open[section] });
          // A list opened low down would otherwise sit out of sight.
          if (!open[section]) requestAnimationFrame(() => header.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
        }}>
          {title}
        </button>
      </h2>
      {open[section] && (
        <ul aria-label={`${title} themes`}>
          {themes.map((theme) => (
            <li key={theme.id}>
              <button aria-pressed={theme.id === active} onClick={() => { pick(theme.id); setShown(section); }}>{theme.name}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const chosen = {
    pieces: [PIECE_THEMES.find((t) => t.id === pieceTheme)?.name, 'pieces'],
    grid: [GRID_THEMES.find((t) => t.id === gridTheme)?.name, 'grid'],
    clear: [CLEAR_THEMES.find((t) => t.id === clearTheme)?.name, 'clearing animation'],
  };

  return (
    <div className="themes-tab">
      <div className="theme-lists">
        {list('pieces', 'Pieces', PIECE_THEMES, pieceTheme, (id) => update({ ...settings, pieceTheme: id }))}
        {list('grid', 'Grid', GRID_THEMES, gridTheme, (id) => update({ ...settings, gridTheme: id }))}
        {list('clear', 'Clearing animations', CLEAR_THEMES, clearTheme, (id) => update({ ...settings, clearTheme: id }))}
      </div>
      <div className="theme-preview">
        {shown
          ? <canvas ref={canvas} role="img" aria-label={`Preview of ${chosen[shown].join(' ')}`} />
          : <p className="hint">Select a theme to preview it.</p>}
      </div>
    </div>
  );
}
