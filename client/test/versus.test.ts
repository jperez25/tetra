import { describe, expect, it } from 'vitest';
import { Bot, botLevel, emptyBoard, replay } from '../../core/src';
import { Session } from '../src/session';

const timing = { holdDelayMs: 90, repeatMs: 15, softDropMs: 35 };
const versus = (level = botLevel(9), seed = 4) => new Session({ seed }, timing, 0, 0, new Bot({ seed }, level));
const run = (session: Session, until: number) => {
  for (let now = 16; now <= until; now += 16) session.update(now);
};

describe('against the computer', () => {
  it('delivers the bot’s junk and keeps a replayable log', () => {
    const session = versus();
    // An idle player: gravity only, while the bot attacks.
    run(session, 120_000);
    expect(session.log.some((input) => 'junk' in input)).toBe(true);
    expect(session.outcome).toBe('lost');
    expect(replay(session.options, session.log, session.state.timeMs)).toEqual(session.state);
  });

  it('sends the player’s attacks to the bot', () => {
    const session = versus();
    const board = emptyBoard(10, 24);
    for (let y = 20; y < 24; y++) board[y] = board[y]!.map((_, x) => (x ? { kind: 'junk', pearl: false } : null));
    // One stray block, so this is not a perfect clear.
    board[19]![9] = { kind: 'junk', pearl: false };
    session.state = { ...session.state, board, piece: { kind: 'I', pearl: -1, rotation: 1, x: -2, y: 4 } };
    session.press('hardDrop', 0);
    expect(session.opponent!.state.pendingJunk).toMatchObject([{ rows: 4 }]);
  });

  it('is won when the bot tops out, and then stops', () => {
    const session = versus();
    session.opponent!.state = { ...session.opponent!.state, status: 'lost' };
    expect(session.outcome).toBe('won');
    const frozen = session.state;
    session.update(10_000);
    session.press('hardDrop', 10_000);
    expect(session.state).toBe(frozen);
  });
});
