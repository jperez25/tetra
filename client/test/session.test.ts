import { describe, expect, it } from 'vitest';
import { pieceCells, replay } from '../../core/src';
import { Session } from '../src/session';
import { DEFAULT_BINDINGS, commandFor, rebind } from '../src/settings';

const timing = { holdDelayMs: 90, repeatMs: 15, softDropMs: 35 };
const start = (countdown = 0) => new Session({ seed: 2 }, timing, 0, countdown);
const left = (s: Session) => Math.min(...pieceCells(s.state.piece).map(([x]) => x));

describe('held movement', () => {
  it('moves at once, waits the hold delay, then repeats between frames', () => {
    const session = start();
    const x = left(session);
    session.press('left', 0);
    expect(left(session)).toBe(x - 1);
    session.update(89);
    expect(left(session)).toBe(x - 1);
    session.update(90);
    expect(left(session)).toBe(x - 2);
    // One late frame still performs every repeat that fell due (105, 120).
    session.update(125);
    expect(left(session)).toBe(Math.max(0, x - 4));
  });

  it('stops on release', () => {
    const session = start();
    session.press('left', 0);
    session.release('left', 50);
    const x = left(session);
    session.update(400);
    expect(left(session)).toBe(x);
  });

  it('lets the newest direction win, then returns to the one still held', () => {
    const session = start();
    session.press('left', 0);
    session.press('right', 10);
    session.update(400);
    const rightEdge = left(session);
    session.release('right', 400);
    session.update(489);
    expect(left(session)).toBe(rightEdge);
    session.update(490);
    expect(left(session)).toBe(rightEdge - 1);
  });

  it('charges during the countdown without moving', () => {
    const session = start(1500);
    const x = left(session);
    session.press('left', 100);
    session.update(1499);
    expect(left(session)).toBe(x);
    expect(session.state.timeMs).toBe(0);
    session.update(1520);
    expect(left(session)).toBeLessThan(x);
  });

  it('repeats soft drop', () => {
    const session = start();
    const y = session.state.piece.y;
    session.press('softDrop', 0);
    session.update(70);
    expect(session.state.piece.y).toBe(y + 3);
  });
});

describe('session', () => {
  it('does not run while paused', () => {
    const session = start();
    session.press('left', 0);
    session.pause(10);
    const frozen = session.state;
    session.update(5000);
    session.press('hardDrop', 5000);
    expect(session.state).toBe(frozen);
    session.resume(6000);
    session.update(6100);
    expect(session.state.timeMs).toBe(110);
    // The held key was let go by pausing.
    expect(left(session)).toBe(Math.min(...pieceCells(frozen.piece).map(([x]) => x)));
  });

  it('keeps a log that replays to the same state', () => {
    const session = start();
    const actions = ['left', 'rotateCw', 'hardDrop', 'pocket', 'right', 'softDrop'] as const;
    let now = 0;
    for (let i = 0; i < 200; i++) {
      const action = actions[(i * 7) % actions.length]!;
      session.press(action, (now += 13.7));
      session.release(action, (now += (i % 5) * 61.3));
    }
    expect(replay(session.options, session.log, session.state.timeMs)).toEqual(session.state);
  });
});

describe('key bindings', () => {
  it('moves a key from its old command to the new one', () => {
    const next = rebind(DEFAULT_BINDINGS, 'left', 'KeyZ');
    expect(commandFor(next, 'KeyZ')).toBe('left');
    expect(next.rotateCcw).toEqual([]);
    expect(commandFor(next, 'ArrowLeft')).toBeUndefined();
  });
});
