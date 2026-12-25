import { pieceCells, pieceShapes, type ActivePiece, type PieceKind, type Shape } from './pieces';

export interface Cell {
  readonly kind: PieceKind | 'junk';
  readonly pearl: boolean;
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
    if (row.some((cell) => cell === null)) return true;
    rows.push(y);
    cells.push(row);
    pearls += row.filter((cell) => cell!.pearl).length;
    return false;
  });
  const width = board[0]!.length;
  return { board: [...emptyBoard(width, rows.length), ...kept], rows, cells, pearls };
}

export function removeBottomRows(board: Board, count: number): Board {
  const width = board[0]!.length;
  return [...emptyBoard(width, count), ...board.slice(0, board.length - count)];
}

/** Pushes junk in from below. `overflow` is true if occupied cells left the top. */
export function addJunk(board: Board, count: number, hole: number): { board: Board; overflow: boolean } {
  const width = board[0]!.length;
  const junk = Array.from({ length: count }, () =>
    Array.from({ length: width }, (_, x): Cell | null =>
      x === hole ? null : { kind: 'junk', pearl: false },
    ),
  );
  const all = [...board, ...junk];
  const overflow = all.slice(0, count).some((row) => row.some((cell) => cell !== null));
  return { board: all.slice(count), overflow };
}
