import { describe, expect, it } from 'vitest';
import { removeBottomRows, solidRows } from '../src/board';
import { step } from '../src/game';
import { VERSUS_RULES } from '../src/rules';
import { setup, verticalI } from './helpers';

const match = (bottom: string[], timeMs: number) =>
  setup(bottom, verticalI(9), { timeMs }, { rules: VERSUS_RULES });

describe('sudden death', () => {
  it('waits two minutes', () => {
    expect(solidRows(step(match([], 119_999), 'hardDrop').state.board)).toBe(0);
  });

  it('then raises a row every five seconds, making up any owed', () => {
    expect(solidRows(step(match([], 120_000), 'hardDrop').state.board)).toBe(1);
    const { state, events } = step(match([], 130_000), 'hardDrop');
    expect(events).toContainEqual({ type: 'solid', rows: 3 });
    expect(solidRows(state.board)).toBe(3);
  });

  it('cannot be cleared or surged away', () => {
    const first = step(match([], 120_000), 'hardDrop').state;
    const next = step(first, 'hardDrop');
    expect(next.events.map((e) => e.type)).not.toContain('clear');
    expect(solidRows(next.state.board)).toBe(1);
    expect(solidRows(removeBottomRows(next.state.board, 2))).toBe(1);
  });

  it('is off outside a match', () => {
    expect(solidRows(step(setup([], verticalI(9), { timeMs: 500_000 }), 'hardDrop').state.board)).toBe(0);
  });

  it('ends the game once it reaches the top', () => {
    expect(step(match([], 260_000), 'hardDrop').state.status).toBe('lost');
  });
});
