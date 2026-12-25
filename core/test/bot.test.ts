import { describe, expect, it } from 'vitest';
import { Bot, BOT_LEVELS, findPlacements, type BotLevel } from '../src/bot';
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
    const bot = new Bot({ seed: 1 }, BOT_LEVELS.medium);
    bot.state = setup(Array<string>(4).fill('.#########'), { kind: 'I', rotation: 0, x: 2, y: 2 });
    bot.runTo(5000);
    expect(bot.state.rowsCleared).toBeGreaterThanOrEqual(4);
  });

  it('plays the same game twice from one seed', () => {
    expect(solo(BOT_LEVELS.easy, 5, 30000).bot.state).toEqual(solo(BOT_LEVELS.easy, 5, 30000).bot.state);
  });

  it('survives and clears rows on hard', () => {
    const { bot, locks } = solo(BOT_LEVELS.hard, 3, 60000);
    expect(bot.state.status).toBe('playing');
    expect(locks).toBeGreaterThan(80);
    expect(bot.state.rowsCleared).toBeGreaterThan(30);
  }, 30_000);

  it('gets stronger with each level', () => {
    const rows = (level: BotLevel) =>
      [1, 2, 3].reduce((sum, seed) => sum + solo(level, seed, 45000).bot.state.rowsCleared, 0);
    const [easy, medium, hard] = [rows(BOT_LEVELS.easy), rows(BOT_LEVELS.medium), rows(BOT_LEVELS.hard)];
    expect(medium).toBeGreaterThan(easy);
    expect(hard).toBeGreaterThan(medium);
  }, 60_000);
});
