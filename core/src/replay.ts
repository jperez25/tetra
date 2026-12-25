import { ACTIONS, advance, createGame, receiveJunk, step, type Action, type GameOptions, type GameState } from './game';

/** Everything that can change a game from outside, stamped with game time. */
export type ReplayInput = { at: number; action: Action } | { at: number; junk: number };

/**
 * Rebuilds a game from its seed and input log. The server can run this to check
 * a result a client claims, so it rejects logs that could not have happened.
 */
export function replay(options: GameOptions, inputs: ReplayInput[], endMs?: number): GameState {
  let state = createGame(options);
  for (const input of inputs) {
    if (input.at < state.timeMs) {
      throw new Error(state.status === 'playing' ? 'input out of order' : 'input after game end');
    }
    state = advance(state, input.at - state.timeMs).state;
    if (state.status !== 'playing') throw new Error('input after game end');
    if ('junk' in input) {
      state = receiveJunk(state, input.junk);
    } else {
      if (!ACTIONS.includes(input.action)) throw new Error('unknown action');
      state = step(state, input.action).state;
    }
  }
  if (endMs !== undefined && endMs > state.timeMs) state = advance(state, endMs - state.timeMs).state;
  return state;
}
