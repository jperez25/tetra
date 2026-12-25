import {
  advance, createGame, receiveJunk, step,
  type Action, type Bot, type GameEvent, type GameOptions, type GameState, type ReplayInput, type Result,
} from '../../core/src';
import { Repeater, type Timing } from './repeater';

/**
 * One game, alone or against a bot, run against the wall clock. It has no DOM code: callers pass
 * in the current time, which keeps it testable.
 */
export class Session {
  state: GameState;
  paused = false;
  /** Everything needed, with the seed, to replay this game. */
  readonly log: ReplayInput[] = [];
  private events: GameEvent[] = [];
  private rivalEvents: GameEvent[] = [];
  private readonly repeater: Repeater;
  /** Negative during the countdown; from 0 it is game time. */
  private clock: number;
  private last: number;

  constructor(
    readonly options: GameOptions,
    timing: Timing,
    now: number,
    countdownMs = 1500,
    readonly opponent: Bot | null = null,
  ) {
    this.state = createGame(options);
    this.repeater = new Repeater(timing);
    this.clock = -countdownMs;
    this.last = now;
  }

  get countdownMs(): number {
    return Math.max(0, -this.clock);
  }

  /** The result for this player. Against a bot, outlasting it wins. */
  get outcome(): GameState['status'] {
    if (this.state.status !== 'playing') return this.state.status;
    return this.opponent?.state.status === 'lost' ? 'won' : 'playing';
  }

  update(now: number): void {
    const elapsed = Math.max(0, now - this.last);
    this.last = Math.max(now, this.last);
    if (this.paused || this.outcome !== 'playing') return;
    this.clock += elapsed;
    const target = Math.floor(this.clock);

    // Run held-key repeats at the exact moment each falls due, between gravity steps.
    let due = this.repeater.nextDue();
    while (due !== null && due <= target) {
      this.advanceTo(due);
      const action = this.repeater.fire();
      if (due >= 0) this.apply(action);
      due = this.repeater.nextDue();
    }
    this.advanceTo(target);
  }

  press(action: Action, now: number): void {
    this.update(now);
    if (this.paused) return;
    this.repeater.press(action, Math.floor(this.clock));
    // Keys held through the countdown charge up, but nothing moves yet.
    if (this.clock >= 0) this.apply(action);
  }

  release(action: Action, now: number): void {
    this.update(now);
    this.repeater.release(action, Math.floor(this.clock));
  }

  pause(now: number): void {
    this.update(now);
    this.paused = true;
    this.repeater.releaseAll();
  }

  resume(now: number): void {
    this.paused = false;
    this.last = now;
  }

  drainEvents(): GameEvent[] {
    return this.events.splice(0);
  }

  /** What happened on the computer's board, for drawing it. */
  drainRivalEvents(): GameEvent[] {
    return this.rivalEvents.splice(0);
  }

  /** Runs both games up to `time`, in the order things happen. */
  private advanceTo(time: number): void {
    const bot = this.opponent;
    while (bot && this.outcome === 'playing' && bot.nextAt <= time) {
      const at = bot.nextAt;
      this.advancePlayer(at);
      this.runBot(at);
    }
    this.advancePlayer(time);
    this.runBot(time);
  }

  private advancePlayer(time: number): void {
    if (this.outcome !== 'playing' || time <= this.state.timeMs) return;
    this.take(advance(this.state, time - this.state.timeMs));
  }

  private runBot(time: number): void {
    if (!this.opponent || this.outcome !== 'playing') return;
    for (const event of this.opponent.runTo(time)) {
      this.rivalEvents.push(event);
      if (event.type !== 'attack') continue;
      this.state = receiveJunk(this.state, event.rows);
      this.log.push({ at: this.state.timeMs, junk: event.rows });
    }
  }

  private apply(action: Action): void {
    const before = this.state;
    if (this.outcome !== 'playing') return;
    const result = step(before, action);
    const { piece, pocket } = result.state;
    if (piece === before.piece && pocket === before.pocket && result.events.length === 0) return;
    this.log.push({ at: before.timeMs, action });
    this.take(result);
  }

  private take(result: Result): void {
    this.state = result.state;
    this.events.push(...result.events);
    for (const event of result.events) {
      if (event.type === 'attack') this.opponent?.receive(event.rows);
    }
  }
}
