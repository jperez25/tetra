import type { Action } from '../../core/src';

export interface Timing {
  holdDelayMs: number;
  repeatMs: number;
  softDropMs: number;
  /** 0 or absent: a held rotate key turns once. */
  rotateRepeatMs?: number;
}

type Direction = 'left' | 'right';
type Rotation = 'rotateCw' | 'rotateCcw';

/**
 * Turns held keys into repeated moves. It works on its own millisecond clock, not
 * on frames, so a 15 ms repeat stays accurate on a 60 Hz screen.
 */
export class Repeater {
  /** Held directions, most recently pressed last. */
  private held: Direction[] = [];
  private shiftAt = 0;
  private dropAt: number | null = null;
  /** Held rotations, most recently pressed last. Stays empty while rotate repeat is off. */
  private turning: Rotation[] = [];
  private turnAt = 0;

  constructor(private readonly timing: Timing) {}

  press(action: Action, at: number): void {
    if (action === 'left' || action === 'right') {
      this.held = [...this.held.filter((d) => d !== action), action];
      this.shiftAt = at + this.timing.holdDelayMs;
    } else if (action === 'softDrop') {
      this.dropAt = at + this.timing.softDropMs;
    } else if ((action === 'rotateCw' || action === 'rotateCcw') && this.timing.rotateRepeatMs) {
      this.turning = [...this.turning.filter((r) => r !== action), action];
      this.turnAt = at + this.timing.rotateRepeatMs;
    }
  }

  release(action: Action, at: number): void {
    if (action === 'softDrop') this.dropAt = null;
    if (action === 'rotateCw' || action === 'rotateCcw') {
      const wasTurning = this.turning.at(-1) === action;
      this.turning = this.turning.filter((r) => r !== action);
      if (wasTurning) this.turnAt = at + this.timing.rotateRepeatMs!;
    }
    if (action !== 'left' && action !== 'right') return;
    const wasActive = this.held.at(-1) === action;
    this.held = this.held.filter((d) => d !== action);
    // Falling back to a still-held direction charges again from the start.
    if (wasActive) this.shiftAt = at + this.timing.holdDelayMs;
  }

  releaseAll(): void {
    this.held = [];
    this.dropAt = null;
    this.turning = [];
  }

  /** When the next repeat is due, or null if nothing is held. */
  nextDue(): number | null {
    const due = Math.min(this.shiftDue(), this.dropAt ?? Infinity, this.turnDue());
    return due === Infinity ? null : due;
  }

  /** Consumes the repeat that is due first and returns its action. */
  fire(): Action {
    // Ties go to movement, then soft drop. Each fire moves its own time on, so none starves.
    const due = this.nextDue();
    if (due === this.shiftDue()) {
      this.shiftAt += this.timing.repeatMs;
      return this.held.at(-1)!;
    }
    if (due === this.dropAt) {
      this.dropAt! += this.timing.softDropMs;
      return 'softDrop';
    }
    this.turnAt += this.timing.rotateRepeatMs!;
    return this.turning.at(-1)!;
  }

  private shiftDue(): number {
    return this.held.length > 0 ? this.shiftAt : Infinity;
  }

  private turnDue(): number {
    return this.turning.length > 0 ? this.turnAt : Infinity;
  }
}
