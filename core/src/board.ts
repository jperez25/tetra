import { pieceCells, pieceShapes, type ActivePiece, type PieceKind, type Shape } from './pieces';

export interface Cell {
  readonly kind: PieceKind | 'junk';
  readonly pearl: boolean;
  /** Sudden death rock. A row of it never clears or goes away. */
  readonly solid?: boolean;
  /** Which piece the cell came from and how it joined it. Junk has none. */
  readonly body?: Shape & { readonly id: number };
}

/** board[y][x]; row 0 is the top (hidden) row. */
export type Board = (Cell | null)[][];

export function emptyRow(width: number): (Cell | null)[] {
  return new Array<Cell | null>(width).fill(null);
}

export function emptyBoard(width: number, rows: number): Board {
  return Array.from({ length: rows }, () => emptyRow(width));
}

export function collides(board: Board, piece: ActivePiece): boolean {
  return pieceCells(piece).some(([x, y]) => board[y]?.[x] !== null);
}

export function merge(board: Board, piece: ActivePiece, id = 0): Board {
  const next = board.map((row) => row.slice());
  const shapes = pieceShapes(piece);
  pieceCells(piece).forEach(([x, y], i) => {
    next[y]![x] = { kind: piece.kind, pearl: i === piece.pearl, body: { id, ...shapes[i]! } };
  });
  return next;
}

export function clearFullRows(board: Board): { board: Board; rows: number[]; cells: Board; pearls: number } {
  const rows: number[] = [];
  const cells: Board = [];
  let pearls = 0;
  const kept = board.filter((row, y) => {
    if (row.some((cell) => cell === null || cell.solid)) return true;
    rows.push(y);
    cells.push(row);
    pearls += row.filter((cell) => cell!.pearl).length;
    return false;
  });
  const width = board[0]!.length;
  return { board: [...emptyBoard(width, rows.length), ...kept], rows, cells, pearls };
}

/** How many rows of solid rock sit at the bottom. */
export function solidRows(board: Board): number {
  let count = 0;
  while (count < board.length && board[board.length - 1 - count]![0]?.solid) count++;
  return count;
}

/** Removes the lowest rows that can go: those just above any solid rock. */
export function removeBottomRows(board: Board, count: number): Board {
  const width = board[0]!.length;
  const rock = board.length - solidRows(board);
  return [...emptyBoard(width, count), ...board.slice(0, rock - count), ...board.slice(rock)];
}

/** Puts `rows` in at height `at`, pushing everything above up. */
function raise(board: Board, rows: Board, at: number): { board: Board; overflow: boolean } {
  const all = [...board.slice(0, at), ...rows, ...board.slice(at)];
  const overflow = all.slice(0, rows.length).some((row) => row.some((cell) => cell !== null));
  return { board: all.slice(rows.length), overflow };
}

/** Pushes junk in from below, above any solid rock. `overflow` is true if occupied cells left the top. */
export function addJunk(board: Board, count: number, hole: number): { board: Board; overflow: boolean } {
  const width = board[0]!.length;
  const junk = Array.from({ length: count }, () =>
    Array.from({ length: width }, (_, x): Cell | null =>
      x === hole ? null : { kind: 'junk', pearl: false },
    ),
  );
  return raise(board, junk, board.length - solidRows(board));
}

/** Pushes solid rock in at the very bottom. */
export function addSolid(board: Board, count: number): { board: Board; overflow: boolean } {
  const rock = Array.from({ length: count }, () =>
    Array.from({ length: board[0]!.length }, (): Cell => ({ kind: 'junk', pearl: false, solid: true })),
  );
  return raise(board, rock, board.length);
}
