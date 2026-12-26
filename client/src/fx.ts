import type { Cell, GameEvent, PieceKind } from '../../core/src';
import { COLORS } from './sprites';
import type { ClearTheme } from './themes';
import { ROCK_COLORS } from './themes/mountain';

/** Purely visual state. It never changes the game, so it can never delay input. */

export interface Bubble { x: number; y: number; vx: number; vy: number; r: number; born: number; life: number }
export interface Pop { x: number; y: number; cell: Cell; born: number }
export interface Flight { x: number; y: number; slot: number; born: number }

/** A flying spark. Positions are in cells, speeds in cells per second. */
export interface Spark { x: number; y: number; vx: number; vy: number; gravity: number; born: number; life: number; color: string; size: number }
export interface Blast { x: number; y: number; r: number; born: number; life: number; kind: 'fire' | 'smoke' | 'plasma' | 'dust' }
/** A falling chunk of rock. `shape` is its corners as shares of `r`, going round. */
export interface Rubble { x: number; y: number; vx: number; vy: number; r: number; angle: number; spin: number; born: number; life: number; color: string; shape: number[] }
/** A shockwave. `implode` rings shrink to their centre instead of growing. */
export interface Ring { x: number; y: number; r: number; born: number; life: number; color: string; width: number; implode: boolean }

/** How big each row clear is with the bomb theme, from one row to four. */
export const EXPLOSIONS = [
  { sparks: 2, speed: 4, radius: 0.7, smoke: 0, rings: 0, shake: 2.5, shakeMs: 160, glare: 0 },
  { sparks: 3, speed: 6, radius: 1, smoke: 4, rings: 1, shake: 5, shakeMs: 240, glare: 0 },
  { sparks: 4, speed: 8, radius: 1.3, smoke: 7, rings: 2, shake: 8, shakeMs: 340, glare: 0.16 },
  { sparks: 6, speed: 11, radius: 1.7, smoke: 12, rings: 3, shake: 12, shakeMs: 480, glare: 0.3 },
] as const;

export const MAX_SPARKS = 360;
export const MAX_BLASTS = 80;
export const MAX_RINGS = 10;
export const GLARE_MS = 260;
export const MAX_RUBBLE = 240;
/** Cells per second, per second. */
export const RUBBLE_GRAVITY = 22;
/** Never light up the board more often than this, so chains cannot strobe. */
const GLARE_GAP_MS = 500;
const FIRE_COLORS = ['#fff2b0', '#ffc24a', '#ff7a2a'];
const PLASMA_COLORS = ['#ffd6ff', '#e070ff', '#8a6bff'];

export const POP_MS = 240;
export const FLASH_MS = 160;
export const BANNER_MS = 1000;
export const SURGE_MS = 600;
export const SHAKE_MS = 180;
export const FLIGHT_MS = 500;
export const PERFECT_MS = 1800;
export const PERFECT_STARS = 60;
const GOLD_COLORS = ['#fff6c8', '#ffd75e', '#9ff5ff', '#ffffff'];
const SLIDE_HOLD_MS = 80;
const SLIDE_MS = 160;
/** Retro wipes a cleared row from the middle outwards, one pair of cells per step. */
const WIPE_STEP_MS = 50;

/**
 * How far each row moved down (in rows) when `cleared` rows were removed and then
 * `surged` rows were taken off the bottom.
 */
export function rowShifts(height: number, cleared: number[], surged: number): number[] {
  const shifts = new Array<number>(height).fill(0);
  const kept = [...shifts.keys()].filter((y) => !cleared.includes(y));
  kept.forEach((from, i) => {
    shifts[cleared.length + i] = cleared.length + i - from;
  });
  if (!surged) return shifts;
  return shifts.map((_, y) => (y < surged ? 0 : shifts[y - surged]! + surged));
}

export class Effects {
  bubbles: Bubble[] = [];
  pops: Pop[] = [];
  flights: Flight[] = [];
  flash: { cells: (readonly [number, number])[]; born: number } | null = null;
  banner: { text: string; born: number } | null = null;
  sparks: Spark[] = [];
  blasts: Blast[] = [];
  rings: Ring[] = [];
  rubble: Rubble[] = [];
  glare: { born: number; strength: number; rgb: string } | null = null;
  /** A perfect clear being celebrated. */
  perfect: { born: number } | null = null;
  surgeAt = -Infinity;
  /** Whether sudden death has been announced. */
  private dying = false;
  /** How many pieces of each kind have locked. */
  placed: Partial<Record<PieceKind, number>> = {};
  shakeAt = -Infinity;
  shakeSize = 4;
  shakeMs = SHAKE_MS;
  private slide: { shifts: number[]; born: number; hold: number } | null = null;

  constructor(
    readonly reduced: boolean,
    private readonly random: () => number = Math.random,
    /** What cleared cells do: bubble, explode, crumble or, with `void`, simply vanish. */
    readonly style: ClearTheme = 'bubbles',
  ) {}

  private get bombs(): boolean {
    return this.style === 'bombs';
  }

  handle(events: GameEvent[], height: number, now: number, pearls = 0): void {
    const words: string[] = [];
    let cleared: number[] = [];
    let surged = 0;
    let below = 0;
    const collected: { x: number; y: number }[] = [];
    // A T-spin lock waits here until we know whether it cleared anything.
    let spin: (readonly [number, number])[] | null = null;
    let spinName = 'T-Spin';
    const emptySpin = () => {
      if (!spin) return;
      words.push(spinName);
      if (this.bombs) this.spinBlast(spin, 0, now);
      spin = null;
    };
    for (const event of events) {
      // Void has no clearing animation: rows are simply gone by the next frame.
      if (this.style === 'void' && (event.type === 'clear' || event.type === 'surge' || event.type === 'perfectClear')) {
        this.flash = null;
        // Also ends a junk rise still sliding, which would draw the rows out of place.
        this.slide = null;
        spin = null;
        continue;
      }
      if (event.type === 'lock') {
        emptySpin();
        this.placed[event.kind] = (this.placed[event.kind] ?? 0) + 1;
        if (event.tspin) spin = event.cells;
        spinName = event.mini ? 'T-Spin Mini' : 'T-Spin';
        this.flash = { cells: event.cells, born: now };
        cleared = [];
        surged = 0;
      } else if (event.type === 'clear') {
        this.flash = null;
        cleared = event.rows;
        const count = event.rows.length;
        event.cells.forEach((row, i) => {
          this.burst(row, event.rows[i]!, now, count);
          row.forEach((cell, x) => cell?.pearl && collected.push({ x, y: event.rows[i]! }));
        });
        if (event.backToBack) words.push('Back-to-Back');
        if (event.tspin) {
          words.push(`T-Spin ${event.mini ? 'Mini ' : ''}${['', 'Single', 'Double', 'Triple'][count] ?? ''}!`);
          if (this.bombs) this.spinBlast(spin ?? event.rows.map((y) => [4.5, y] as const), count, now);
        } else {
          const name = ['', '', 'Double!', 'Triple!', 'Quad!'][count];
          if (name) words.push(name);
          if (this.bombs) this.detonate(event.rows, now);
        }
        if (this.style === 'mountain') this.quake(event.rows.length, now);
        // One soft glow for four rows, never a blinking screen.
        if (this.style === 'retro' && count >= 4 && !this.reduced) this.light(0.3, '255,255,255', now);
        spin = null;
        if (event.chain > 0) words.push(`Chain ${event.chain}`);
      } else if (event.type === 'surge') {
        surged += event.cells.length;
        below = event.below ?? 0;
        const rows = event.cells.map((_, i) => height - below - event.cells.length + i);
        event.cells.forEach((row, i) => this.burst(row, rows[i]!, now, event.cells.length));
        words.push('SURGE!');
        this.surgeAt = now;
        this.shake(4, SHAKE_MS, now);
        if (this.bombs) this.detonate(rows, now);
        if (this.style === 'mountain') this.quake(rows.length, now);
      } else if (event.type === 'perfectClear') {
        this.celebrate(height, now);
      } else if (event.type === 'solid') {
        if (!this.dying) words.push('Sudden death!');
        this.dying = true;
        this.shake(4, SHAKE_MS, now);
        this.slide = { shifts: new Array<number>(height).fill(-event.rows), born: now, hold: 0 };
      } else if (event.type === 'junk') {
        this.shake(4, SHAKE_MS, now);
        this.slide = { shifts: new Array<number>(height).fill(-event.rows), born: now, hold: 0 };
      }
    }
    emptySpin();
    if (cleared.length || surged) {
      // Rows of solid rock under a surge stay put.
      const shifts = [...rowShifts(height - below, cleared, surged), ...new Array<number>(below).fill(0)];
      this.slide = { shifts, born: now, hold: this.style === 'retro' ? WIPE_STEP_MS * 5 : SLIDE_HOLD_MS };
    }
    // Pearls collected this time fly to the counter.
    if (!this.reduced) {
      collected.forEach((at, i) => this.flights.push({ ...at, slot: Math.max(0, pearls - 1 - i), born: now }));
    }
    if (words.length) this.banner = { text: words.join('  '), born: now };
  }

  /** Where to draw row `y` right now, as an offset in rows from its real place. */
  offset(y: number, now: number): number {
    if (!this.slide || this.reduced) return 0;
    const t = Math.min(1, Math.max(0, (now - this.slide.born - this.slide.hold) / SLIDE_MS));
    return (this.slide.shifts[y] ?? 0) * (t * t - 1);
  }

  prune(now: number): void {
    if (this.perfect && now - this.perfect.born >= PERFECT_MS) this.perfect = null;
    this.pops = this.pops.filter((p) => now - p.born < POP_MS);
    this.bubbles = this.bubbles.filter((b) => now - b.born < b.life);
    this.flights = this.flights.filter((f) => now - f.born < FLIGHT_MS);
    this.sparks = this.sparks.filter((p) => now - p.born < p.life);
    this.blasts = this.blasts.filter((b) => now - b.born < b.life);
    this.rings = this.rings.filter((r) => now - r.born < r.life);
    this.rubble = this.rubble.filter((r) => now - r.born < r.life);
  }

  /** One shake at a time; a stronger one from the same moment or still running wins. */
  private shake(size: number, ms: number, now: number): void {
    if (now - this.shakeAt < this.shakeMs && size < this.shakeSize) return;
    this.shakeAt = now;
    this.shakeSize = size;
    this.shakeMs = ms;
  }

  private light(strength: number, rgb: string, now: number): void {
    if (!strength || (this.glare && now - this.glare.born < GLARE_GAP_MS)) return;
    this.glare = { born: now, strength, rgb };
  }

  private trim(): void {
    this.sparks = this.sparks.slice(-MAX_SPARKS);
    this.blasts = this.blasts.slice(-MAX_BLASTS);
    this.rings = this.rings.slice(-MAX_RINGS);
    this.rubble = this.rubble.slice(-MAX_RUBBLE);
  }

  private spray(x: number, y: number, count: number, speed: number, gravity: number, colors: string[], now: number): void {
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2;
      const v = speed * (0.35 + this.random() * 0.65);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - (gravity ? speed * 0.3 : 0),
        gravity,
        born: now,
        life: 300 + this.random() * (200 + speed * 45),
        color: colors[Math.floor(this.random() * colors.length)]!,
        size: 0.05 + this.random() * 0.07,
      });
    }
  }

  /** The extras that belong to the whole clear: smoke, shockwaves, shake and glow. */
  private detonate(rows: number[], now: number): void {
    if (this.reduced) return;
    const level = EXPLOSIONS[Math.min(rows.length, 4) - 1]!;
    const middle = rows.reduce((a, b) => a + b, 0) / rows.length + 0.5;
    for (let i = 0; i < level.smoke; i++) {
      this.blasts.push({
        x: this.random() * 10,
        y: middle + (this.random() - 0.5) * rows.length,
        r: level.radius * (0.7 + this.random() * 0.6),
        born: now + 90 + this.random() * 120,
        life: 500 + level.radius * 250,
        kind: 'smoke',
      });
    }
    for (let i = 0; i < level.rings; i++) {
      this.rings.push({
        x: 5, y: middle, r: 5 + rows.length * 1.3 - i, born: now + i * 90, life: 380 + rows.length * 40,
        color: FIRE_COLORS[i]!, width: 0.32 - i * 0.07, implode: false,
      });
    }
    // Four rows also set off one big central fireball.
    if (rows.length >= 4) this.blasts.push({ x: 5, y: middle, r: 5.5, born: now, life: 520, kind: 'fire' });
    this.shake(level.shake, level.shakeMs, now);
    this.light(level.glare, '255,186,100', now);
    this.trim();
  }

  /** The perfect clear: gold shockwaves and stars rising from the whole emptied board. */
  private celebrate(height: number, now: number): void {
    this.perfect = { born: now };
    if (this.reduced) return;
    // The middle of the visible board, below the rows hidden above it.
    const middle = height / 2 + 2;
    for (let i = 0; i < 3; i++) {
      this.rings.push({
        x: 5, y: middle, r: 9 - i * 1.5, born: now + 120 + i * 220, life: 700,
        color: GOLD_COLORS[i]!, width: 0.3, implode: false,
      });
    }
    for (let i = 0; i < PERFECT_STARS; i++) {
      this.sparks.push({
        x: this.random() * 10,
        y: height - this.random() * 14,
        vx: (this.random() - 0.5) * 2,
        vy: -3 - this.random() * 7,
        gravity: 3,
        born: now + this.random() * 500,
        life: 700 + this.random() * 500,
        color: GOLD_COLORS[i % GOLD_COLORS.length]!,
        size: 0.08 + this.random() * 0.1,
      });
    }
    this.shake(6, 320, now);
    this.trim();
  }

  /** T-spins look different: violet plasma that draws in, then swirls out from the T. */
  private spinBlast(cells: (readonly [number, number])[], rows: number, now: number): void {
    if (this.reduced) return;
    const x = cells.reduce((sum, c) => sum + c[0], 0) / cells.length + 0.5;
    const y = cells.reduce((sum, c) => sum + c[1], 0) / cells.length + 0.5;
    this.rings.push({ x, y, r: 2.5 + rows, born: now, life: 220, color: '#e070ff', width: 0.22, implode: true });
    for (let i = 0; i < rows; i++) {
      this.rings.push({
        x, y, r: 4 + rows * 1.5 - i, born: now + 180 + i * 90, life: 420,
        color: PLASMA_COLORS[i]!, width: 0.3 - i * 0.06, implode: false,
      });
    }
    this.blasts.push({ x, y, r: 1.4 + rows * 0.9, born: now + (rows ? 150 : 0), life: 340 + rows * 80, kind: 'plasma' });
    // Spiral arms.
    const arms = 3 + rows;
    const perArm = 4 + rows * 2;
    for (let arm = 0; arm < arms; arm++) {
      for (let i = 0; i < perArm; i++) {
        const angle = (arm / arms) * Math.PI * 2 + i * 0.28;
        const v = 2.5 + i * (0.5 + rows * 0.2);
        this.sparks.push({
          x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, gravity: 0,
          born: now + (rows ? 160 : 0) + i * 12, life: 380 + rows * 110,
          color: PLASMA_COLORS[(arm + i) % 3]!, size: 0.08 + rows * 0.015,
        });
      }
    }
    if (rows) {
      this.shake(3 + rows * 2.5, 200 + rows * 80, now);
      this.light(0.08 + rows * 0.07, '190,110,255', now);
    }
    this.trim();
  }

  /** A cell breaks into four chunks and a puff of dust. */
  private crumble(cell: Cell, x: number, y: number, born: number): void {
    for (let i = 0; i < 4; i++) {
      const right = i % 2;
      const lower = i > 1 ? 1 : 0;
      this.rubble.push({
        x: x + 0.27 + right * 0.46,
        y: y + 0.27 + lower * 0.46,
        vx: (right ? 1 : -1) * (0.3 + this.random() * 1.8),
        vy: (lower ? 0.5 : -1.5) - this.random() * 2.5,
        r: 0.22 + this.random() * 0.14,
        angle: this.random() * Math.PI * 2,
        spin: (this.random() - 0.5) * 9,
        born,
        life: 650 + this.random() * 350,
        color: ROCK_COLORS[cell.kind],
        shape: Array.from({ length: 5 }, () => 0.65 + this.random() * 0.55),
      });
    }
    this.blasts.push({ x: x + 0.5, y: y + 0.7, r: 0.6 + this.random() * 0.4, born, life: 420 + this.random() * 200, kind: 'dust' });
    this.trim();
  }

  /** The ground jolts, harder for more rows. */
  private quake(rows: number, now: number): void {
    if (this.reduced) return;
    const level = Math.min(Math.max(rows, 1), 4);
    this.shake(1 + level * 1.8, 120 + level * 70, now);
  }

  private burst(row: (Cell | null)[], y: number, now: number, rows: number): void {
    const level = EXPLOSIONS[Math.min(rows, 4) - 1]!;
    row.forEach((cell, x) => {
      if (!cell) return;
      if (this.bombs) {
        // The fuse burns outwards from the middle of the row.
        const born = this.reduced ? now : now + Math.abs(x - (row.length - 1) / 2) * 14;
        this.pops.push({ x, y, cell, born });
        if (this.reduced) return;
        this.blasts.push({ x: x + 0.5, y: y + 0.5, r: level.radius, born, life: 260 + rows * 55, kind: 'fire' });
        this.spray(x + 0.5, y + 0.5, level.sparks, level.speed, 14, [...FIRE_COLORS, COLORS[cell.kind]], born);
        this.trim();
        return;
      }
      if (this.style === 'mountain') {
        // The row gives way from one end to the other.
        const born = this.reduced ? now : now + x * 6 + this.random() * 15;
        this.pops.push({ x, y, cell, born });
        if (!this.reduced) this.crumble(cell, x, y, born);
        return;
      }
      if (this.style === 'retro') {
        const step = Math.floor(Math.abs(x - (row.length - 1) / 2));
        this.pops.push({ x, y, cell, born: this.reduced ? now : now + step * WIPE_STEP_MS });
        return;
      }
      this.pops.push({ x, y, cell, born: now });
      if (this.reduced) return;
      for (let i = 0; i < 4; i++) {
        this.bubbles.push({
          x: x + this.random(),
          y: y + this.random(),
          vx: (this.random() - 0.5) * 3,
          vy: -1 - this.random() * 4,
          r: 0.07 + this.random() * 0.16,
          born: now,
          life: 450 + this.random() * 550,
        });
      }
    });
  }
}
