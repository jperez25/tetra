import { describe, expect, it } from 'vitest';
import { advance, createGame, gravityInterval, step } from '../src/game';
import { setup } from './helpers';

const grounded = () => setup([], { kind: 'O', rotation: 0, x: 3, y: 22 }, { lowestY: 22 });

describe('gravity', () => {
  it('drops one row per interval', () => {
    const state = createGame({ seed: 1 });
    expect(advance(state, 799).state.piece.y).toBe(state.piece.y);
    expect(advance(state, 800).state.piece.y).toBe(state.piece.y + 1);
  });

  it('speeds up with cleared rows, down to a floor', () => {
    const state = createGame({ seed: 1 });
    expect(gravityInterval({ ...state, rowsCleared: 10 })).toBe(740);
    expect(gravityInterval({ ...state, rowsCleared: 1000 })).toBe(80);
  });

  it('gives the same result however time is sliced', () => {
    const start = createGame({ seed: 9 });
    let sliced = start;
    for (let i = 0; i < 4000; i++) sliced = advance(sliced, 15).state;
    expect(sliced).toEqual(advance(start, 60000).state);
  });

  it('rejects bad time values', () => {
    const state = createGame({ seed: 1 });
    expect(() => advance(state, -1)).toThrow();
    expect(() => advance(state, 1.5)).toThrow();
  });
});

describe('lock delay', () => {
  it('locks after 500 ms on the ground', () => {
    expect(advance(grounded(), 499).events).toEqual([]);
    expect(advance(grounded(), 500).events[0]?.type).toBe('lock');
  });

  it('restarts when the piece moves', () => {
    let state = advance(grounded(), 400).state;
    state = step(state, 'left').state;
    expect(advance(state, 499).events).toEqual([]);
  });

  it('cannot be stalled forever', () => {
    let state = grounded();
    let locked = false;
    for (let i = 0; i < 40 && !locked; i++) {
      state = step(state, i % 2 ? 'left' : 'right').state;
      const result = advance(state, 400);
      state = result.state;
      locked = result.events.some((e) => e.type === 'lock');
      if (locked) expect(i).toBe(15);
    }
    expect(locked).toBe(true);
  });
});
