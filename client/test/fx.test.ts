import { describe, expect, it } from 'vitest';
import type { Cell, GameEvent } from '../../core/src';
import { Effects, MAX_BLASTS, MAX_RINGS, MAX_RUBBLE, MAX_SPARKS, PERFECT_MS, PERFECT_STARS, rowShifts } from '../src/fx';

const full = Array<Cell>(9).fill({ kind: 'I', pearl: false });
const clear: GameEvent = { type: 'clear', rows: [19], cells: [full], chain: 0, pearls: 0, tspin: false };

describe('row shifts', () => {
  it('moves rows above a cleared row down by one', () => {
    expect(rowShifts(5, [3], 0)).toEqual([0, 1, 1, 1, 0]);
  });

  it('handles separated rows', () => {
    expect(rowShifts(5, [1, 3], 0)).toEqual([0, 0, 2, 1, 0]);
  });

  it('adds a Surge on top of a clear', () => {
    expect(rowShifts(5, [], 2)).toEqual([0, 0, 2, 2, 2]);
    expect(rowShifts(6, [5], 2)).toEqual([0, 0, 2, 3, 3, 3]);
  });
});

describe('effects', () => {
  it('bursts into bubbles and then cleans up', () => {
    const fx = new Effects(false);
    fx.handle([clear], 20, 1000);
    expect(fx.pops).toHaveLength(9);
    expect(fx.bubbles).toHaveLength(36);
    expect(fx.offset(10, 1000)).toBe(-1);
    expect(fx.offset(10, 1400)).toBeCloseTo(0);
    fx.prune(5000);
    expect([fx.pops, fx.bubbles, fx.flights].flat()).toEqual([]);
  });

  it('stays calm with reduced effects', () => {
    const fx = new Effects(true);
    fx.handle([clear], 20, 1000);
    expect(fx.bubbles).toEqual([]);
    expect(fx.offset(10, 1000)).toBe(0);
  });
});

const bombs = (reduced = false) => new Effects(reduced, () => 0.5, 'bombs');
const lock = (tspin: boolean): GameEvent => ({ type: 'lock', kind: 'T', cells: [[3, 18], [4, 18], [5, 18], [4, 19]], tspin });
const cleared = (count: number, tspin = false): GameEvent => ({
  ...clear,
  rows: Array.from({ length: count }, (_, i) => 20 - count + i),
  cells: Array(count).fill(full),
  tspin,
});

describe('bomb explosions', () => {
  it('escalates from one row to four', () => {
    const sizes = [1, 2, 3, 4].map((count) => {
      const fx = bombs();
      fx.handle([cleared(count)], 20, 1000);
      expect(fx.bubbles).toEqual([]);
      return [fx.sparks.length, fx.blasts.length, fx.shakeSize, fx.shakeMs];
    });
    for (let i = 1; i < 4; i++) sizes[i]!.forEach((n, j) => expect(n).toBeGreaterThan(sizes[i - 1]![j]!));
  });

  it('gives T-spins their own style and names them', () => {
    const fx = bombs();
    fx.handle([lock(true), cleared(2, true)], 20, 1000);
    expect(fx.banner?.text).toBe('T-Spin Double!');
    expect(fx.blasts.some((b) => b.kind === 'plasma')).toBe(true);
    expect(fx.rings.some((r) => r.implode)).toBe(true);
  });

  it('marks a T-spin that clears nothing without shaking', () => {
    const fx = bombs();
    fx.handle([lock(true)], 20, 1000);
    expect(fx.banner?.text).toBe('T-Spin');
    expect(fx.sparks.length).toBeGreaterThan(0);
    expect(fx.shakeAt).toBe(-Infinity);
  });

  it('blows up Surge rows', () => {
    const fx = bombs();
    fx.handle([{ type: 'surge', cells: [full, full] }], 20, 1000);
    expect(fx.pops).toHaveLength(18);
    expect(fx.blasts.length).toBeGreaterThan(0);
  });

  it('stays bounded and does not strobe', () => {
    const fx = bombs();
    for (let i = 0; i < 20; i++) fx.handle([cleared(4)], 20, 1000 + i * 10);
    expect(fx.sparks.length).toBeLessThanOrEqual(MAX_SPARKS);
    expect(fx.blasts.length).toBeLessThanOrEqual(MAX_BLASTS);
    expect(fx.rings.length).toBeLessThanOrEqual(MAX_RINGS);
    expect(fx.glare?.born).toBe(1000);
    fx.prune(9000);
    expect([fx.pops, fx.sparks, fx.blasts, fx.rings].flat()).toEqual([]);
  });

  it('only fades with reduced effects', () => {
    const fx = bombs(true);
    fx.handle([lock(true), cleared(3, true), { type: 'surge', cells: [full] }], 20, 1000);
    expect([fx.sparks, fx.blasts, fx.rings, fx.bubbles].flat()).toEqual([]);
    expect(fx.glare).toBeNull();
    expect(fx.pops.every((p) => p.born === 1000)).toBe(true);
  });
});

describe('perfect clear', () => {
  const perfect: GameEvent = { type: 'perfectClear' };

  it('celebrates on top of the normal clear, then cleans up', () => {
    for (const style of ['bubbles', 'bombs', 'mountain'] as const) {
      const plain = new Effects(false, () => 0.5, style);
      plain.handle([cleared(4)], 24, 1000);
      const fx = new Effects(false, () => 0.5, style);
      fx.handle([cleared(4), perfect], 24, 1000);
      expect(fx.perfect?.born).toBe(1000);
      expect(fx.banner?.text).toBe('Quad!');
      expect(fx.pops).toHaveLength(plain.pops.length);
      expect(fx.sparks).toHaveLength(plain.sparks.length + PERFECT_STARS);
      expect(fx.rings.length).toBeGreaterThan(plain.rings.length);
      fx.prune(1000 + PERFECT_MS);
      expect(fx.perfect).toBeNull();
    }
  });

  it('is only a banner with reduced effects', () => {
    const fx = bombs(true);
    fx.handle([cleared(4), perfect], 24, 1000);
    expect(fx.perfect?.born).toBe(1000);
    expect([fx.sparks, fx.rings, fx.blasts, fx.bubbles].flat()).toEqual([]);
    expect(fx.shakeAt).toBe(-Infinity);
  });
});

describe('crumbling rocks', () => {
  const rocks = (reduced = false) => new Effects(reduced, () => 0.5, 'mountain');

  it('breaks each cell into falling chunks and dust, then cleans up', () => {
    const fx = rocks();
    fx.handle([cleared(1)], 20, 1000);
    expect(fx.rubble).toHaveLength(full.length * 4);
    expect(fx.blasts.every((b) => b.kind === 'dust')).toBe(true);
    expect([fx.bubbles, fx.sparks].flat()).toEqual([]);
    fx.prune(5000);
    expect([fx.pops, fx.rubble, fx.blasts].flat()).toEqual([]);
  });

  it('jolts harder for more rows and stays bounded', () => {
    const one = rocks();
    one.handle([cleared(1)], 20, 1000);
    const four = rocks();
    four.handle([cleared(4)], 20, 1000);
    expect(four.shakeSize).toBeGreaterThan(one.shakeSize);
    for (let i = 0; i < 20; i++) four.handle([cleared(4)], 20, 1000 + i);
    expect(four.rubble.length).toBeLessThanOrEqual(MAX_RUBBLE);
  });

  it('only fades with reduced effects', () => {
    const fx = rocks(true);
    fx.handle([cleared(3)], 20, 1000);
    expect([fx.rubble, fx.blasts].flat()).toEqual([]);
    expect(fx.shakeAt).toBe(-Infinity);
  });
});

describe('void clearing', () => {
  const plain = () => new Effects(false, () => 0.5, 'void');
  const nothing = (fx: Effects) => {
    expect([fx.pops, fx.bubbles, fx.flights, fx.sparks, fx.blasts, fx.rings, fx.rubble].flat()).toEqual([]);
    expect([fx.flash, fx.glare, fx.banner, fx.perfect]).toEqual([null, null, null, null]);
    expect([fx.shakeAt, fx.surgeAt]).toEqual([-Infinity, -Infinity]);
    for (let y = 0; y < 24; y++) expect(fx.offset(y, 1000)).toBe(0);
  };

  it('deletes rows with no animation at all', () => {
    const fx = plain();
    const pearly = Array<Cell>(9).fill({ kind: 'I', pearl: true });
    fx.handle([
      lock(true),
      { ...clear, rows: [23], cells: [pearly], chain: 2, pearls: 9, tspin: true },
      { type: 'surge', cells: [full, full] },
      { type: 'perfectClear' },
    ], 24, 1000, 5);
    nothing(fx);
  });

  it('still shows junk rising, but drops that slide when rows clear', () => {
    const fx = plain();
    fx.handle([{ type: 'junk', rows: 2 }], 24, 1000);
    expect(fx.offset(10, 1000)).toBe(2);
    fx.handle([cleared(1)], 24, 1000);
    expect(fx.offset(10, 1000)).toBe(0);
  });
});
