import type { Board, Cell } from '../src/board';
import { createGame, type GameOptions, type GameState } from '../src/game';
import type { ActivePiece } from '../src/pieces';

/**
 * Builds a board from the bottom rows as text:
 * "." empty, "#" filled, "*" filled with a pearl.
 */
export function boardFrom(state: GameState, bottom: string[]): Board {
  const board = state.board.map((row) => row.map((): Cell | null => null));
  bottom.forEach((text, i) => {
    if (text.length !== state.rules.width) throw new Error(`bad row "${text}"`);
    board[board.length - bottom.length + i] = [...text].map((c): Cell | null =>
      c === '.' ? null : { kind: 'junk', pearl: c === '*' },
    );
  });
  return board;
}

export function setup(
  bottom: string[],
  piece: Partial<ActivePiece> = {},
  overrides: Partial<GameState> = {},
  options: Partial<GameOptions> = {},
): GameState {
  const state = createGame({ seed: 1, ...options });
  return {
    ...state,
    board: boardFrom(state, bottom),
    piece: { ...state.piece, ...piece },
    ...overrides,
  };
}

/** A vertical I piece in column `column`, high above the stack. */
export function verticalI(column: number): Partial<ActivePiece> {
  return { kind: 'I', pearl: -1, rotation: 1, x: column - 2, y: 4 };
}

export function filled(state: GameState): number {
  return state.board.flat().filter(Boolean).length;
}
