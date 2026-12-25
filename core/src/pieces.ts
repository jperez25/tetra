export const PIECE_KINDS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as const;
export type PieceKind = (typeof PIECE_KINDS)[number];
export type Rotation = 0 | 1 | 2 | 3;
export type Point = readonly [x: number, y: number];

export interface PieceSpec {
  kind: PieceKind;
  /** Which of the 4 cells holds a pearl, or -1 for none. */
  pearl: number;
}

export interface ActivePiece extends PieceSpec {
  rotation: Rotation;
  /** Top-left of the piece's rotation box, in board coordinates (y grows downward). */
  x: number;
  y: number;
}

const SPAWN: Record<PieceKind, { size: number; cells: Point[] }> = {
  I: { size: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
  O: { size: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  T: { size: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  S: { size: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  Z: { size: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  J: { size: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  L: { size: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
};

export function boxSize(kind: PieceKind): number {
  return SPAWN[kind].size;
}

/** Board positions of the 4 cells. Cell order is stable across rotations, so pearls stay put. */
export function pieceCells(piece: ActivePiece): Point[] {
  const { size, cells } = SPAWN[piece.kind];
  return cells.map(([cx, cy]) => {
    let x = cx;
    let y = cy;
    // The O piece does not move when rotated.
    const turns = piece.kind === 'O' ? 0 : piece.rotation;
    for (let i = 0; i < turns; i++) [x, y] = [size - 1 - y, x];
    return [piece.x + x, piece.y + y];
  });
}

// Standard SRS wall kicks, written with y pointing UP as in the published tables.
type KickTable = Record<string, Point[]>;

const JLSTZ_KICKS: KickTable = {
  '01': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '10': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '12': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '21': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '23': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '32': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '30': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '03': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
};

const I_KICKS: KickTable = {
  '01': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  '10': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  '12': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
  '21': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  '23': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  '32': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  '30': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  '03': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
};

/** Offsets to try, in board coordinates (y down). */
export function kicks(kind: PieceKind, from: Rotation, to: Rotation): Point[] {
  if (kind === 'O') return [[0, 0]];
  const table = kind === 'I' ? I_KICKS : JLSTZ_KICKS;
  return table[`${from}${to}`]!.map(([x, y]) => [x, 0 - y]);
}

/** How one cell joins the rest of its piece. Only looks use it, so themes can draw a piece as one shape. */
export interface Shape {
  /** Sides that continue into another cell of the piece: 1 up, 2 right, 4 down, 8 left. */
  links: number;
  head: boolean;
}

/** A path through each piece, as pairs of cell indexes, and the cell at the head end. The T has to fork. */
const SPINE: Record<PieceKind, { joints: [number, number][]; head: number }> = {
  I: { joints: [[0, 1], [1, 2], [2, 3]], head: 0 },
  O: { joints: [[0, 1], [1, 3], [3, 2]], head: 0 },
  T: { joints: [[0, 2], [1, 2], [2, 3]], head: 0 },
  S: { joints: [[1, 0], [0, 3], [3, 2]], head: 1 },
  Z: { joints: [[0, 1], [1, 2], [2, 3]], head: 0 },
  J: { joints: [[0, 1], [1, 2], [2, 3]], head: 0 },
  L: { joints: [[0, 3], [3, 2], [2, 1]], head: 0 },
};

/** The shape of each of the piece's cells, in `pieceCells` order. */
export function pieceShapes(piece: ActivePiece): Shape[] {
  const cells = pieceCells(piece);
  const { joints, head } = SPINE[piece.kind];
  const shapes = cells.map((_, i) => ({ links: 0, head: i === head }));
  for (const [a, b] of joints) {
    const dx = cells[b]![0] - cells[a]![0];
    const dy = cells[b]![1] - cells[a]![1];
    const side = dy < 0 ? 1 : dx > 0 ? 2 : dy > 0 ? 4 : 8;
    shapes[a]!.links |= side;
    shapes[b]!.links |= side > 2 ? side >> 2 : side << 2;
  }
  return shapes;
}
