import { describe, expect, it } from 'vitest';
import { oldSchool, retro } from '../src/modes/classic';
import { survival, survivalRiseMs } from '../src/modes/survival';
import { ULTRA_MS, ultra } from '../src/modes/ultra';
import { advance, createGame, step } from '../src/game';

describe('ultra', () => {
  it('ends as a win at exactly two minutes, unless topped out first', () => {
    // Slow gravity, so nothing stacks up before the clock runs out.
    const state = createGame({ seed: 1, variant: ultra, rules: { gravityMs: 1_000_000 } });
    const almost = advance(state, ULTRA_MS - 1).state;
    expect(almost.status).toBe('playing');
    const done = advance(almost, 5000).state;
    expect(done.status).toBe('won');
    expect(done.timeMs).toBe(ULTRA_MS);
  });
});

describe('survival', () => {
  it('queues junk on a timer that shortens with the level', () => {
    const state = createGame({ seed: 1, variant: survival, rules: { gravityMs: 1_000_000 } });
    expect(advance(state, 11_999).state.pendingJunk).toEqual([]);
    expect(advance(state, 24_000).state.pendingJunk).toEqual([1, 1]);
    expect(survivalRiseMs(state)).toBe(12_000);
    expect(survivalRiseMs({ ...state, rowsCleared: 190 })).toBe(4_000);
  });
});

describe('retro and old school', () => {
  it('have no pocket, and retro has no hard drop', () => {
    for (const variant of [retro, oldSchool]) {
      const state = createGame({ seed: 1, variant });
      expect(step(state, 'pocket').state.pocket).toBeNull();
    }
    const state = createGame({ seed: 1, variant: retro });
    expect(step(state, 'hardDrop').state.piece).toEqual(state.piece);
    expect(state.queue.every((piece) => piece.pearl === -1)).toBe(true);
  });
});
