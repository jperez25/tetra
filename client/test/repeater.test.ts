import { describe, expect, it } from 'vitest';
import type { Action } from '../../core/src';
import { Repeater, type Timing } from '../src/repeater';
import { Session } from '../src/session';

const timing: Timing = { holdDelayMs: 100, repeatMs: 50, softDropMs: 40, rotateRepeatMs: 70 };

/** Every repeat due up to `until`, as [time, action]. */
function run(repeater: Repeater, until: number): [number, Action][] {
  const fired: [number, Action][] = [];
  for (let due = repeater.nextDue(); due !== null && due <= until; due = repeater.nextDue()) {
    fired.push([due, repeater.fire()]);
  }
  return fired;
}

describe('rotate repeat', () => {
  it.each([0, undefined])('turns once per press when set to %s', (rotateRepeatMs) => {
    const repeater = new Repeater({ ...timing, rotateRepeatMs });
    repeater.press('rotateCw', 0);
    expect(repeater.nextDue()).toBeNull();
    repeater.release('rotateCw', 10);
    expect(repeater.nextDue()).toBeNull();
  });

  it('keeps turning while held and stops on release', () => {
    const repeater = new Repeater(timing);
    repeater.press('rotateCcw', 0);
    expect(run(repeater, 150)).toEqual([[70, 'rotateCcw'], [140, 'rotateCcw']]);
    repeater.release('rotateCcw', 150);
    expect(repeater.nextDue()).toBeNull();
  });

  it('lets the newest rotate key win, then returns to the one still held', () => {
    const repeater = new Repeater(timing);
    repeater.press('rotateCw', 0);
    repeater.press('rotateCcw', 10);
    expect(run(repeater, 80)).toEqual([[80, 'rotateCcw']]);
    repeater.release('rotateCcw', 100);
    expect(run(repeater, 170)).toEqual([[170, 'rotateCw']]);
  });

  it('runs beside movement and soft drop without starving any of them', () => {
    // Equal intervals make every repeat a tie.
    const repeater = new Repeater({ holdDelayMs: 20, repeatMs: 20, softDropMs: 20, rotateRepeatMs: 20 });
    repeater.press('rotateCw', 0);
    repeater.press('softDrop', 0);
    repeater.press('left', 0);
    expect(run(repeater, 40)).toEqual([
      [20, 'left'], [20, 'softDrop'], [20, 'rotateCw'],
      [40, 'left'], [40, 'softDrop'], [40, 'rotateCw'],
    ]);
  });

  it('is cleared by releaseAll', () => {
    const repeater = new Repeater(timing);
    repeater.press('rotateCw', 0);
    repeater.press('left', 0);
    repeater.releaseAll();
    expect(repeater.nextDue()).toBeNull();
  });

  it('turns the piece in a session until paused', () => {
    const session = new Session({ seed: 2 }, timing, 0, 0);
    const turns = () => session.log.filter((e) => 'action' in e && e.action === 'rotateCw').length;
    session.press('rotateCw', 0);
    session.update(145);
    expect(turns()).toBe(3);
    session.pause(150);
    session.resume(1000);
    session.update(1400);
    expect(turns()).toBe(3);
  });
});
