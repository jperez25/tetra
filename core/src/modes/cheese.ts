import { addJunk, type Board } from '../board';
import type { GameEvent, GameState, Variant } from '../game';
import { randomInt } from '../rng';

/**
 * Dig through `targetRows` rows of garbage ("cheese"), `startRows` of them on the board at once.
 *
 * state.data: `left` garbage rows still to clear, `reserve` rows not yet on the board,
 * `hole` the column of the last row added (-1 before the first), `pieces` locked so far.
 *
 * Refills wait for a lock that removes nothing, so the stack never rises in the middle of a chain.
 */
export function cheese(startRows: number, targetRows: number): Variant {
  return {
    setup(state) {
      state.data = { left: targetRows, reserve: targetRows, hole: -1, pieces: 0 };
      addCheese(state, Math.min(startRows, targetRows));
    },
    afterLock(state, removed, events) {
      const dug = cheeseRows(removed);
      state.data = { ...state.data, left: state.data.left! - dug, pieces: state.data.pieces! + 1 };
      if (removed.length > 0) return;
      const onBoard = state.data.left! - state.data.reserve!;
      addCheese(state, Math.min(startRows - onBoard, state.data.reserve!), events);
    },
    isWon: (state) => state.data.left === 0,
  };
}

function cheeseRows(rows: Board): number {
  return rows.filter((row) => row.some((cell) => cell?.kind === 'junk')).length;
}

/** Pushes rows in from below one at a time, each with its hole in a new column. */
function addCheese(state: GameState, count: number, events?: GameEvent[]): void {
  if (count <= 0) return;
  let { hole } = state.data as { hole: number };
  let added = 0;
  let overflow = false;
  while (added < count && !overflow) {
    // Junk is always at the bottom, so this is the hole the new row will sit under, even after a Surge.
    const bottom = state.board[state.board.length - 1]!;
    const above = bottom.some((cell) => cell?.kind === 'junk')
      ? bottom.findIndex((cell) => cell?.kind !== 'junk')
      : hole;
    const [roll, seed] = randomInt(state.junkSeed, state.rules.width - (above < 0 ? 0 : 1));
    state.junkSeed = seed;
    hole = above >= 0 && roll >= above ? roll + 1 : roll;
    const result = addJunk(state.board, 1, hole);
    state.board = result.board;
    overflow = result.overflow;
    added++;
  }
  state.data = { ...state.data, reserve: state.data.reserve! - added, hole };
  events?.push({ type: 'junk', rows: added });
  if (overflow) {
    state.status = 'lost';
    events?.push({ type: 'topOut' });
  }
}
