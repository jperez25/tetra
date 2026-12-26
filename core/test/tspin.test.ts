import { describe, expect, it } from 'vitest';
import { step, type GameState } from '../src/game';
import { setup, verticalI } from './helpers';

/** A T already turned into its slot: the last move was a rotation. */
const spun = (bottom: string[], x: number, rotation: 0 | 1 | 2 | 3, y: number, overrides: Partial<GameState> = {}) =>
  setup(bottom, { kind: 'T', pearl: -1, rotation, x, y }, { rotated: true, ...overrides });

const lock = (state: GameState) => {
  const result = step(state, 'hardDrop');
  const clear = result.events.find((e) => e.type === 'clear');
  const sent = result.events.reduce((sum, e) => sum + (e.type === 'attack' ? e.rows : 0), 0);
  return { ...result, clear, sent };
};

// Rows are 24 deep, so a three row box resting on the floor starts at y 21.
const DOUBLE = ['##........', '#...######', '##.#######'];

describe('t-spins', () => {
  it('scores a double and sends four', () => {
    const { state, sent, clear } = lock(spun(DOUBLE, 1, 2, 21));
    expect(clear).toMatchObject({ tspin: true });
    expect(state.score).toBe(1200);
    expect(sent).toBe(4);
  });

  it('sends two more back to back', () => {
    const { sent, clear } = lock(spun(DOUBLE, 1, 2, 21, { backToBack: true }));
    expect(clear).toMatchObject({ backToBack: true });
    expect(sent).toBe(6);
  });

  it('calls it a Mini without both front corners', () => {
    // Nub up against the floor: only one of the two upper corners is filled.
    const { state, sent, clear } = lock(spun(['#.........', '...#######'], 0, 0, 22));
    expect(clear).toMatchObject({ mini: true });
    expect(state.score).toBe(200);
    expect(sent).toBe(1);
  });

  it('counts for nothing without a rotation', () => {
    const { clear } = lock(spun(DOUBLE, 1, 2, 21, { rotated: false }));
    expect(clear).toMatchObject({ tspin: false });
  });
});

describe('back to back fours', () => {
  const rows = Array<string>(5).fill('#########.');

  it('sends four, then six', () => {
    const first = lock(setup(rows, verticalI(9)));
    expect(first.sent).toBe(4);
    const again = setup(rows, verticalI(9), { backToBack: first.state.backToBack });
    expect(lock(again).sent).toBe(6);
  });

  it('is broken by a smaller clear', () => {
    const { state } = lock(setup(['#########.', '########..'], verticalI(9), { backToBack: true }));
    expect(state.backToBack).toBe(false);
  });
});
