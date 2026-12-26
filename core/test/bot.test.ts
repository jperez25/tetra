import { describe, expect, it } from 'vitest';
import { Bot, botLevel, findPlacements, type BotLevel } from '../src/bot';
import { step } from '../src/game';
import { setup } from './helpers';

/** Lets a bot play alone and reports how it did. */
function solo(level: BotLevel, seed: number, ms: number) {
  const bot = new Bot({ seed }, level);
  const events = bot.runTo(ms);
  return { bot, locks: events.filter((e) => e.type === 'lock').length };
}

describe('placements', () => {
  it('reaches every column', () => {
    const state = setup([], { kind: 'O', rotation: 0, x: 3, y: 2 });
    expect(findPlacements(state)).toHaveLength(9);
  });

  it('gives paths that really arrive there', () => {
    const state = setup(['###...####'], { kind: 'T', rotation: 0, x: 3, y: 2 });
    for (const placement of findPlacements(state)) {
      let game = state;
      for (const action of placement.path.slice(0, -1)) game = step(game, action).state;
      expect(game.piece).toEqual(placement.from.piece);
    }
  });

  it('can slide under an overhang', () => {
    const state = setup(['...#######', '..........', '..........'], { kind: 'O', rotation: 0, x: 0, y: 2 });
    const under = setup(['######....', '..........', '..........'], { kind: 'O', rotation: 0, x: 7, y: 2 });
    for (const s of [state, under]) {
      const bottom = s.board.length - 1;
      const reachesFloorUnderRoof = findPlacements(s).some((p) => {
        const cells = step(p.from, 'hardDrop').state.board[bottom]!;
        return cells[3] !== null && cells[4] !== null;
      });
      expect(reachesFloorUnderRoof).toBe(true);
    }
  });
});

describe('bot', () => {
  it('fills an obvious gap', () => {
    const bot = new Bot({ seed: 1 }, botLevel(4));
    bot.state = setup(Array<string>(4).fill('.#########'), { kind: 'I', rotation: 0, x: 2, y: 2 });
    bot.runTo(5000);
    expect(bot.state.rowsCleared).toBeGreaterThanOrEqual(4);
  });

  it('plays the same game twice from one seed', () => {
    expect(solo(botLevel(1), 5, 30000).bot.state).toEqual(solo(botLevel(1), 5, 30000).bot.state);
  });

  it('places pieces at its level speed', () => {
    for (const [level, pps] of [[1, 0.4], [5, 1.1], [9, 2.3]] as const) {
      expect(botLevel(level).pps).toBe(pps);
      expect(solo(botLevel(level), 3, 30000).locks / 30).toBeCloseTo(pps, 0);
    }
  }, 30_000);

  it('survives and clears rows at level 10', () => {
    const { bot, locks } = solo(botLevel(10), 3, 60000);
    expect(bot.state.status).toBe('playing');
    expect(locks).toBeGreaterThan(150);
    expect(bot.state.rowsCleared).toBeGreaterThan(50);
  }, 60_000);

  it('takes a T-spin double when it knows how', () => {
    const bot = new Bot({ seed: 1 }, botLevel(10));
    bot.state = setup(['##........', '#...######', '##.#######'], { kind: 'T', pearl: -1, rotation: 0, x: 4, y: 2 });
    const spins = bot.runTo(400).filter((e) => e.type === 'clear' && e.tspin);
    expect(spins).toHaveLength(1);
  });

  it('gets stronger up the levels', () => {
    const rows = (level: number) =>
      [1, 2, 3].reduce((sum, seed) => sum + solo(botLevel(level), seed, 45000).bot.state.rowsCleared, 0);
    const [low, middle, high] = [rows(1), rows(4), rows(8)];
    expect(middle).toBeGreaterThan(low);
    expect(high).toBeGreaterThan(middle);
  }, 60_000);
});
