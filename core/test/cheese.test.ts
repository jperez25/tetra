import { describe, expect, it } from 'vitest';
import { cheese, createGame, nextPieces, step, type Board, type GameState } from '../src';
import { boardFrom, verticalI } from './helpers';

const game = (start = 5, target = 20, seed = 1) => createGame({ seed, variant: cheese(start, target) });

const junkRows = (board: Board) => board.filter((row) => row.some((cell) => cell?.kind === 'junk'));
const holes = (board: Board) => junkRows(board).map((row) => row.indexOf(null));

/** Sweeps away leftover piece cells, then drops a vertical I into the hole of the top cheese row. */
function dig(state: GameState) {
  const board = state.board.map((row) => row.map((cell) => (cell?.kind === 'junk' ? cell : null)));
  return step({ ...state, board, piece: { ...state.piece, ...verticalI(holes(board)[0]!) } }, 'hardDrop');
}

/** Drops an O where it completes no row. */
function idle(state: GameState) {
  const x = holes(state.board)[0]! >= 5 ? -1 : 7;
  return step({ ...state, piece: { kind: 'O', pearl: -1, rotation: 0, x, y: 4 } }, 'hardDrop');
}

describe('cheese', () => {
  it('starts with one hole per row, never in the same column twice running', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const state = game(10, 40, seed);
      expect(junkRows(state.board)).toHaveLength(10);
      for (const row of junkRows(state.board)) expect(row.filter((c) => c === null)).toHaveLength(1);
      holes(state.board).forEach((hole, i, all) => expect(hole).not.toBe(all[i - 1]));
      expect(state.data).toMatchObject({ left: 40, reserve: 30 });
    }
  });

  it('gives the same cheese for a seed without changing the piece order', () => {
    expect(game(5, 20, 7).board).toEqual(game(5, 20, 7).board);
    expect(game(5, 20, 7).board).not.toEqual(game(5, 20, 8).board);
    expect(nextPieces(game(5, 20, 7))).toEqual(nextPieces(createGame({ seed: 7 })));
  });

  it('counts a dug row and refills only after a lock that clears nothing', () => {
    const start = game();
    const dug = dig(start).state;
    expect(dug.data.left).toBe(19);
    expect(junkRows(dug.board)).toHaveLength(4);
    expect(start.data.left).toBe(20);

    const { state, events } = idle(dug);
    expect(events).toContainEqual({ type: 'junk', rows: 1 });
    expect(junkRows(state.board)).toHaveLength(5);
    expect(state.data).toMatchObject({ left: 19, reserve: 14 });
    holes(state.board).forEach((hole, i, all) => expect(hole).not.toBe(all[i - 1]));
  });

  it('does not count rows without garbage', () => {
    const start = game();
    const board = start.board.map((row) => row.slice());
    board[board.length - 6] = board[0]!.map((_, x) => (x === 0 ? null : { kind: 'T', pearl: false }));
    const { state } = step({ ...start, board, piece: { ...start.piece, ...verticalI(0) } }, 'hardDrop');
    expect(state.rowsCleared).toBe(1);
    expect(state.data.left).toBe(20);
  });

  it('counts garbage removed by a Surge', () => {
    const { state } = dig({ ...game(), pearls: 5 });
    expect(state.data.left).toBe(17);
  });

  it('is won when the last cheese row goes', () => {
    let state = game(5, 5);
    for (let i = 0; i < 5 && state.status === 'playing'; i++) state = dig(state).state;
    expect(state.status).toBe('won');
    expect(state.data).toMatchObject({ left: 0, reserve: 0 });
  });

  it('is lost when a refill pushes cells off the top', () => {
    const start = game();
    const board = boardFrom(start, ['#########.']);
    board[0]![0] = { kind: 'T', pearl: false };
    const piece = { kind: 'O' as const, pearl: -1, rotation: 0 as const, x: 3, y: 4 };
    const { state, events } = step({ ...start, board, piece, data: { ...start.data, left: 16 } }, 'hardDrop');
    expect(state.status).toBe('lost');
    expect(events).toContainEqual({ type: 'topOut' });
  });
});
