import { describe, expect, it } from 'vitest';
import { step } from '../src/game';
import { filled, setup, verticalI } from './helpers';

const GAP_LEFT = '.#########';
// Keeps one cell around after clears, so the chain tests start from real stacks.
const REMAINDER = '.........#';

describe('clearing rows', () => {
  it('removes full rows and shifts the rest down', () => {
    const state = setup([REMAINDER, GAP_LEFT], verticalI(0));
    const { state: next, events } = step(state, 'hardDrop');
    expect(events.map((e) => e.type)).toContain('clear');
    expect(next.rowsCleared).toBe(1);
    // 1 remainder + 3 leftover cells of the I.
    expect(filled(next)).toBe(4);
    expect(next.board.at(-1)![9]).not.toBeNull();
  });

  it.each([
    [1, 0, 100],
    [2, 1, 300],
    [3, 2, 500],
    [4, 4, 800],
  ])('%i rows send %i junk and score %i', (rows, junk, score) => {
    const state = setup([REMAINDER, ...Array<string>(rows).fill(GAP_LEFT)], verticalI(0));
    const before = step(state, 'hardDrop');
    const attack = before.events.find((e) => e.type === 'attack');
    expect(attack?.type === 'attack' ? attack.rows : 0).toBe(junk);
    // Plus 16 rows of hard drop at 2 points each.
    expect(before.state.score).toBe(score + 32);
  });

  it('rewards chained clears and resets the chain on a miss', () => {
    let state = setup([GAP_LEFT], verticalI(0));
    state = step(state, 'hardDrop').state;
    expect(state.chain).toBe(0);

    state = { ...setup([GAP_LEFT], verticalI(0)), chain: state.chain };
    const second = step(state, 'hardDrop');
    expect(second.state.chain).toBe(1);
    expect(second.events).toContainEqual({ type: 'attack', rows: 1 });

    const miss = step(second.state, 'hardDrop');
    expect(miss.state.chain).toBe(-1);
  });

  it('ends a sprint at its row goal', () => {
    const state = setup([GAP_LEFT], verticalI(0), { rowsCleared: 19 }, { goalRows: 20 });
    const { state: next, events } = step(state, 'hardDrop');
    expect(next.status).toBe('won');
    expect(events.at(-1)).toEqual({ type: 'goal' });
    expect(step(next, 'left').state).toBe(next);
  });
});
