import { describe, expect, it } from 'vitest';
import { advance, createGame, gravityInterval, step } from '../src/game';
import { marathon, MARATHON_GRAVITY_MS, marathonLevel } from '../src/modes/marathon';
import { setup, verticalI } from './helpers';

const start = () => createGame({ seed: 1, variant: marathon });
const at = (rowsCleared: number) => ({ ...start(), rowsCleared });

describe('marathon', () => {
  it('levels up every 10 rows and stops at 20', () => {
    expect([0, 9, 10, 189, 190, 200, 999].map((rows) => marathonLevel(at(rows)))).toEqual([1, 1, 2, 19, 20, 20, 20]);
  });

  it('gets strictly faster each level, in whole milliseconds', () => {
    expect(MARATHON_GRAVITY_MS).toHaveLength(20);
    MARATHON_GRAVITY_MS.forEach((ms, i) => {
      expect(Number.isInteger(ms) && ms > 0).toBe(true);
      if (i > 0) expect(ms).toBeLessThan(MARATHON_GRAVITY_MS[i - 1]!);
      expect(gravityInterval(at(i * 10))).toBe(ms);
    });
  });

  it('keeps the level 20 speed in endurance', () => {
    expect(gravityInterval(at(1000))).toBe(gravityInterval(at(190)));
  });

  it('drops at the speed of the level', () => {
    const state = at(190);
    expect(advance(state, 16).state.piece.y).toBe(state.piece.y);
    expect(advance(state, 17).state.piece.y).toBe(state.piece.y + 1);
  });

  it('has no win condition', () => {
    const state = setup(['#########.'], verticalI(9), { rowsCleared: 199 }, { variant: marathon });
    const next = step(state, 'hardDrop').state;
    expect(next.rowsCleared).toBe(200);
    expect(next.status).toBe('playing');
  });

  it('ends by topping out', () => {
    let state = at(190);
    for (let i = 0; i < 100 && state.status === 'playing'; i++) state = step(state, 'hardDrop').state;
    expect(state.status).toBe('lost');
  });
});
