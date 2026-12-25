import type { Action } from '../../core/src';

export interface Timing {
  holdDelayMs: number;
  repeatMs: number;
  softDropMs: number;
}

type Direction = 'left' | 'right';

/**
 * Turns held keys into repeated moves. It works on its own millisecond clock, not
 * on frames, so a 15 ms repeat stays accurate on a 60 Hz screen.
 */
export class Repeater {
  /** Held directions, most recently pressed last. */
  private held: Direction[] = [];
  private shiftAt = 0;
  private dropAt: number | null = null;

  constructor(private readonly timing: Timing) {}

  press(action: Action, at: number): void {
    if (action === 'left' || action === 'right') {
      this.held = [...this.held.filter((d) => d !== action), action];
      this.shiftAt = at + this.timing.holdDelayMs;
    } else if (action === 'softDrop') {
      this.dropAt = at + this.timing.softDropMs;
    }
  }

  release(action: Action, at: number): void {
    if (action === 'softDrop') this.dropAt = null;
    if (action !== 'left' && action !== 'right') return;
    const wasActive = this.held.at(-1) === action;
    this.held = this.held.filter((d) => d !== action);
    // Falling back to a still-held direction charges again from the start.
    if (wasActive) this.shiftAt = at + this.timing.holdDelayMs;
  }

  releaseAll(): void {
    this.held = [];
    this.dropAt = null;
  }

  /** When the next repeat is due, or null if nothing is held. */
  nextDue(): number | null {
    const shift = this.held.length > 0 ? this.shiftAt : null;
    if (shift === null) return this.dropAt;
    return this.dropAt === null ? shift : Math.min(shift, this.dropAt);
  }

  /** Consumes the repeat that is due first and returns its action. */
  fire(): Action {
    if (this.held.length > 0 && (this.dropAt === null || this.shiftAt <= this.dropAt)) {
      this.shiftAt += this.timing.repeatMs;
      return this.held.at(-1)!;
    }
    this.dropAt! += this.timing.softDropMs;
    return 'softDrop';
  }
}
