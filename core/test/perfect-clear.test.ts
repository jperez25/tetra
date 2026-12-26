import { describe, expect, it } from 'vitest';
import { step, type GameEvent, type GameState, type Variant } from '../src/game';
import { cheese } from '../src/modes/cheese';
import type { ActivePiece } from '../src/pieces';
import { DEFAULT_RULES } from '../src/rules';
import { filled, setup, verticalI } from './helpers';

const { perfectClearScore, perfectClearJunk, rowScore, rowJunk } = DEFAULT_RULES;
const QUAD = Array<string>(4).fill('#########.');
/** A flat I piece that fills columns 2 to 5. */
const flatI: Partial<ActivePiece> = { kind: 'I', pearl: -1, rotation: 0, x: 2, y: 4 };
const GAP = '##....####';

const drop = (state: GameState) => step(state, 'hardDrop');
const types = (events: GameEvent[]) => events.map((e) => e.type);
const attack = (events: GameEvent[]) => events.find((e) => e.type === 'attack')?.rows ?? 0;
/** Points for the fall itself, which vary with the height of the stack. */
const dropScore = (before: GameState, events: GameEvent[]) => {
  const lock = events.find((e) => e.type === 'lock')!;
  return (lock.cells[0]![1] - (before.piece.y + (before.piece.rotation === 0 ? 1 : 0))) * DEFAULT_RULES.hardDropScore;
};

describe('perfect clear', () => {
  it('adds a score bonus and extra junk when the board is left empty', () => {
    const before = setup(QUAD, verticalI(9));
    const { state, events } = drop(before);
    expect(filled(state)).toBe(0);
    expect(types(events)).toEqual(['lock', 'clear', 'perfectClear', 'attack']);
    expect(state.score).toBe(dropScore(before, events) + rowScore[4]! + perfectClearScore);
    expect(attack(events)).toBe(rowJunk[4]! + perfectClearJunk);
  });

  it('is not given while any block remains', () => {
    const { events } = drop(setup(['#.........', ...QUAD], verticalI(9)));
    expect(types(events)).not.toContain('perfectClear');
    expect(attack(events)).toBe(rowJunk[4]!);
  });

  it('is not given for a lock that removes nothing', () => {
    const { events } = drop(setup([], flatI));
    expect(types(events)).toEqual(['lock']);
  });

  it('uses its junk to cancel incoming junk first', () => {
    const { state, events } = drop(setup(QUAD, verticalI(9), { pendingJunk: [{ rows: 3, at: 0 }] }));
    expect(state.pendingJunk).toEqual([]);
    expect(attack(events)).toBe(rowJunk[4]! + perfectClearJunk - 3);
  });

  it('counts when a Surge removes what was left', () => {
    const before = setup(['##....###*', '#########.'], flatI, { pearls: DEFAULT_RULES.pearlsPerSurge - 1 });
    const { state, events } = drop(before);
    expect(filled(state)).toBe(0);
    expect(types(events)).toEqual(['lock', 'clear', 'surge', 'perfectClear', 'attack']);
    expect(attack(events)).toBe(DEFAULT_RULES.surgeJunk + perfectClearJunk);
  });

  it('counts on the clear that wins a sprint', () => {
    const before = setup([GAP], flatI, {}, { goalRows: 1 });
    const { state, events } = drop(before);
    expect(state.status).toBe('won');
    expect(types(events)).toEqual(['lock', 'clear', 'perfectClear', 'attack', 'goal']);
    expect(state.score).toBeGreaterThanOrEqual(perfectClearScore);
  });

  it('is judged before the mode refills the board', () => {
    const refill: Variant = {
      afterLock(state, removed) {
        if (removed.length) state.board = state.board.map((row) => row.map(() => ({ kind: 'junk', pearl: false })));
      },
    };
    const { state, events } = drop(setup([GAP], flatI, {}, { variant: refill }));
    expect(filled(state)).toBeGreaterThan(0);
    expect(types(events)).toContain('perfectClear');
  });

  it('works in cheese', () => {
    const { events } = drop(setup([GAP], flatI, {}, { variant: cheese(5, 20) }));
    expect(types(events)).toContain('perfectClear');
  });

  it('takes its numbers from the rules', () => {
    const rules = { perfectClearScore: 7, perfectClearJunk: 0 };
    const before = setup(QUAD, verticalI(9), {}, { rules });
    const { state, events } = drop(before);
    expect(state.score).toBe(dropScore(before, events) + rowScore[4]! + 7);
    expect(attack(events)).toBe(rowJunk[4]!);
  });
});
