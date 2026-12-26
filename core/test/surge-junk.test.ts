import { describe, expect, it } from 'vitest';
import { receiveJunk, step } from '../src/game';
import { setup, verticalI } from './helpers';

const PEARL_ROW = '.*########';

describe('pearls and Surge', () => {
  it('collects pearls from cleared rows', () => {
    const state = setup([PEARL_ROW], verticalI(0));
    expect(step(state, 'hardDrop').state.pearls).toBe(1);
  });

  it('Surges at 5: removes the bottom 2 rows and sends 2 junk', () => {
    const keep = ['#.........', '##........', '###.......'];
    const state = setup([PEARL_ROW, ...keep], verticalI(0), { pearls: 4 });
    const { state: next, events } = step(state, 'hardDrop');
    expect(events.map((e) => e.type)).toEqual(['lock', 'clear', 'surge', 'attack']);
    expect(events).toContainEqual({ type: 'attack', rows: 2 });
    expect(next.pearls).toBe(0);
    // Of the three kept rows only the top one survives the Surge, now at the bottom.
    expect(next.board.at(-1)!.map((c) => (c ? '#' : '.')).join('')).toBe('#.........');
  });
});

/** Moves the clock past the warning. */
const warned = <T extends { timeMs: number }>(state: T): T => ({ ...state, timeMs: 2500 });

describe('junk', () => {
  const miss = () => setup(['#.........'], { kind: 'O', rotation: 0, x: 4, y: 2 });

  it('waits for a lock, then rises from below with one shared hole', () => {
    const waiting = warned(receiveJunk(miss(), 3));
    expect(waiting.board).toEqual(miss().board);
    const { state, events } = step(waiting, 'hardDrop');
    expect(events).toContainEqual({ type: 'junk', rows: 3 });
    const holes = state.board.slice(-3).map((row) => row.findIndex((c) => c === null));
    expect(new Set(holes).size).toBe(1);
    expect(state.board.slice(-3).flat().filter(Boolean)).toHaveLength(27);
    expect(state.pendingJunk).toEqual([]);
  });

  it('is cancelled by your own attack first', () => {
    // The extra block on top stops this from being a perfect clear.
    const rows = ['.........#', '.#########', '.#########', '.#########', '.#########'];
    const state = receiveJunk(setup(rows, verticalI(0)), 3);
    const result = step(state, 'hardDrop');
    expect(result.state.pendingJunk).toEqual([]);
    expect(result.events).toContainEqual({ type: 'attack', rows: 1 });
  });

  it('does not land on a lock that clears rows', () => {
    const state = receiveJunk(setup(['.#########'], verticalI(0)), 2);
    expect(step(state, 'hardDrop').state.pendingJunk).toMatchObject([{ rows: 2 }]);
  });

  it('cannot land until its warning is over', () => {
    const early = step(receiveJunk(miss(), 3), 'hardDrop');
    expect(early.events.map((e) => e.type)).not.toContain('junk');
    expect(early.state.pendingJunk).toEqual([{ rows: 3, at: 2500 }]);
  });

  it('times each attack on its own, while the total adds up', () => {
    const first = receiveJunk(miss(), 4);
    const both = receiveJunk({ ...first, timeMs: 1000 }, 4);
    expect(both.pendingJunk).toEqual([{ rows: 4, at: 2500 }, { rows: 4, at: 3500 }]);
    const { state, events } = step({ ...both, timeMs: 2500 }, 'hardDrop');
    expect(events).toContainEqual({ type: 'junk', rows: 4 });
    expect(state.pendingJunk).toEqual([{ rows: 4, at: 3500 }]);
  });

  it('ignores invalid amounts', () => {
    const state = miss();
    for (const rows of [0, -1, 1.5, NaN]) expect(receiveJunk(state, rows)).toBe(state);
  });
});

describe('topping out', () => {
  it('loses when junk pushes the stack off the top', () => {
    const state = warned(receiveJunk(setup(['#.........'], { kind: 'O', x: 4, y: 2 }), 24));
    const { state: next, events } = step(state, 'hardDrop');
    expect(next.status).toBe('lost');
    expect(events.at(-1)).toEqual({ type: 'topOut' });
  });

  it('loses when a piece locks entirely above the board', () => {
    // Stack reaching the top visible row, with a gap so nothing clears.
    const stack = Array<string>(20).fill('#########.');
    const state = setup(stack, { kind: 'O', rotation: 0, x: 3, y: 2 });
    expect(step(state, 'hardDrop').state.status).toBe('lost');
  });

  it('loses when the next piece has no room to spawn', () => {
    const stack = Array<string>(21).fill('#########.');
    const state = setup(stack, { kind: 'I', rotation: 1, x: 7, y: 2 });
    expect(step(state, 'pocket').state.status).toBe('lost');
  });
});
