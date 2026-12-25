import { describe, expect, it } from 'vitest';
import { ACTIONS, advance, createGame, receiveJunk, step, type Action } from '../src/game';
import { replay, type ReplayInput } from '../src/replay';
import { randomInt } from '../src/rng';

/** Plays a random but reproducible game, logging every input. */
function record(seed: number) {
  let state = createGame({ seed });
  const inputs: ReplayInput[] = [];
  let rng = seed + 100;
  const roll = (bound: number) => {
    const [value, next] = randomInt(rng, bound);
    rng = next;
    return value;
  };
  for (let i = 0; i < 500 && state.status === 'playing'; i++) {
    state = advance(state, roll(300)).state;
    if (state.status !== 'playing') break;
    if (roll(40) === 0) {
      inputs.push({ at: state.timeMs, junk: 1 });
      state = receiveJunk(state, 1);
    } else {
      const action: Action = ACTIONS[roll(ACTIONS.length)]!;
      inputs.push({ at: state.timeMs, action });
      state = step(state, action).state;
    }
  }
  return { state, inputs };
}

describe('replay', () => {
  it('rebuilds a match exactly from seed and inputs', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { state, inputs } = record(seed);
      expect(replay({ seed }, inputs, state.timeMs)).toEqual(state);
    }
  });

  it('survives a trip through JSON', () => {
    const { state, inputs } = record(8);
    expect(replay({ seed: 8 }, JSON.parse(JSON.stringify(inputs)), state.timeMs)).toEqual(state);
  });

  it('rejects impossible logs', () => {
    expect(() => replay({ seed: 1 }, [{ at: 50, action: 'left' }, { at: 10, action: 'left' }])).toThrow(/order/);
    expect(() => replay({ seed: 1 }, [{ at: 0, action: 'teleport' as Action }])).toThrow(/unknown/);
    expect(() => replay({ seed: 1 }, [{ at: 10_000_000, action: 'left' }])).toThrow(/game end/);
  });
});
