import { describe, expect, it } from 'vitest';
import { createGame, gravityInterval, step } from '../src/game';
import { sprint } from '../src/modes/sprint';
import { DEFAULT_RULES } from '../src/rules';
import { setup, verticalI } from './helpers';

/** One row that a vertical I in column 0 completes. */
const ready = ['.#########'];

describe('sprint', () => {
  it.each([40, 100, 200])('sets a %i row goal', (rows) => {
    expect(createGame({ seed: 1, variant: sprint(rows) }).goalRows).toBe(rows);
  });

  it('keeps gravity constant for the whole run', () => {
    const state = createGame({ seed: 1, variant: sprint(200) });
    for (const rowsCleared of [0, 10, 40, 100, 199]) {
      expect(gravityInterval({ ...state, rowsCleared })).toBe(DEFAULT_RULES.gravityMs);
    }
  });

  it.each([40, 100, 200])('is won on reaching %i rows', (rows) => {
    const state = setup(ready, verticalI(0), { rowsCleared: rows - 1 }, { variant: sprint(rows) });
    const result = step(state, 'hardDrop');
    expect(result.state.status).toBe('won');
    expect(result.events).toContainEqual({ type: 'goal' });
  });

  it('keeps playing one row short', () => {
    const state = setup(ready, verticalI(0), { rowsCleared: 38 }, { variant: sprint(40) });
    const result = step(state, 'hardDrop');
    expect(result.state.rowsCleared).toBe(39);
    expect(result.state.status).toBe('playing');
  });
});
