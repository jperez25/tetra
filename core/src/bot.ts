import type { Board } from './board';
import { advance, createGame, ghostY, receiveJunk, step, type Action, type GameEvent, type GameOptions, type GameState } from './game';
import { pieceCells } from './pieces';
import { nextRandom, randomInt } from './rng';

export interface BotLevel {
  /** Time between key presses. */
  actionMs: number;
  /** Pause before the first press on each new piece. */
  thinkMs: number;
  /** Chance of settling for a weaker spot. */
  mistakeRate: number;
  usesPocket: boolean;
  /** Also plans where the next piece will go. */
  looksAhead: boolean;
}

export const BOT_LEVELS = {
  easy: { actionMs: 260, thinkMs: 700, mistakeRate: 0.25, usesPocket: false, looksAhead: false },
  medium: { actionMs: 130, thinkMs: 350, mistakeRate: 0.08, usesPocket: true, looksAhead: false },
  hard: { actionMs: 60, thinkMs: 150, mistakeRate: 0, usesPocket: true, looksAhead: true },
} satisfies Record<string, BotLevel>;

export type Difficulty = keyof typeof BOT_LEVELS;

const MOVES: Action[] = ['left', 'right', 'rotateCw', 'rotateCcw', 'softDrop'];

export interface Placement {
  /** Identifies the landing cells, so the same spot can be found again. */
  key: string;
  /** Inputs from the current position, ending in a hard drop. */
  path: Action[];
  /** The game just before the hard drop. */
  from: GameState;
}

/**
 * Every spot the active piece can reach. It searches with `step` itself, so wall
 * kicks and slides under overhangs behave exactly as they do for a player.
 */
export function findPlacements(state: GameState): Placement[] {
  const found = new Map<string, Placement>();
  const id = ({ piece }: GameState) => `${piece.x},${piece.y},${piece.rotation}`;
  const seen = new Set([id(state)]);
  const open: { state: GameState; path: Action[] }[] = [{ state, path: [] }];
  // Where a piece at a given spot lands. Every spot above it shares the answer.
  const floor = new Map<string, number>();
  const landingY = (node: GameState) => {
    const { x, y, rotation } = node.piece;
    const known = floor.get(`${x},${y},${rotation}`);
    if (known !== undefined) return known;
    const landing = ghostY(node);
    for (let row = y; row <= landing; row++) floor.set(`${x},${row},${rotation}`, landing);
    return landing;
  };
  const judged = new Set<string>();

  for (let i = 0; i < open.length; i++) {
    const node = open[i]!;
    const { x, rotation } = node.state.piece;
    const y = landingY(node.state);
    if (!judged.has(`${x},${y},${rotation}`)) {
      judged.add(`${x},${y},${rotation}`);
      const landed = pieceCells({ ...node.state.piece, y });
      // The pearl's position is part of the result, so it is part of the key.
      const pearl = landed[node.state.piece.pearl];
      const key = `${landed.map(String).sort().join(';')}|${pearl ?? ''}`;
      if (!found.has(key)) found.set(key, { key, path: [...node.path, 'hardDrop'], from: node.state });
    }
    for (const action of MOVES) {
      const next = step(node.state, action).state;
      if (seen.has(id(next))) continue;
      seen.add(id(next));
      open.push({ state: next, path: [...node.path, action] });
    }
  }
  return [...found.values()];
}

function shape(board: Board): { height: number; tallest: number; holes: number; bumps: number } {
  const heights = board[0]!.map((_, x) => {
    const top = board.findIndex((row) => row[x]);
    return top < 0 ? 0 : board.length - top;
  });
  let holes = 0;
  heights.forEach((h, x) => {
    for (let y = board.length - h; y < board.length; y++) if (!board[y]![x]) holes++;
  });
  return {
    height: heights.reduce((a, b) => a + b, 0),
    tallest: Math.max(...heights),
    holes,
    bumps: heights.slice(1).reduce((sum, h, x) => sum + Math.abs(h - heights[x]!), 0),
  };
}

/** Drops the piece and judges the board that results. Higher is better. */
function judge(placement: Placement): { value: number; after: GameState } {
  const { state: after, events } = step(placement.from, 'hardDrop');
  if (after.status === 'lost') return { value: -1e9, after };
  let reward = 0;
  for (const event of events) {
    if (event.type === 'clear') reward += 0.76 * event.rows.length + 0.3 * event.pearls;
    else if (event.type === 'attack') reward += 0.5 * event.rows;
  }
  const { height, tallest, holes, bumps } = shape(after.board);
  // Start worrying when fewer than 6 rows of headroom remain.
  const danger = Math.max(0, tallest - (placement.from.rules.height - 6));
  return { value: reward - 0.51 * height - 0.9 * holes - 0.18 * bumps - 1.5 * danger, after };
}

interface Choice {
  key: string;
  value: number;
  pocket: boolean;
}

function rank(state: GameState, level: BotLevel): Choice[] {
  const options = [{ state, pocket: false }];
  if (level.usesPocket && !state.pocketUsed) {
    const swapped = step(state, 'pocket').state;
    if (swapped.status === 'playing') options.push({ state: swapped, pocket: true });
  }
  const judged = options
    .flatMap((o) => findPlacements(o.state).map((p) => ({ key: p.key, pocket: o.pocket, ...judge(p) })))
    .sort((a, b) => b.value - a.value);
  if (!level.looksAhead) return judged;
  // Only the most promising few are worth a second piece of thought.
  return judged
    .slice(0, 6)
    .map((c) => {
      if (c.after.status !== 'playing') return c;
      const best = Math.max(...findPlacements(c.after).map((p) => judge(p).value));
      return { ...c, value: best };
    })
    .sort((a, b) => b.value - a.value);
}

/** A computer player with its own game. Drive it with `runTo` on the match clock. */
export class Bot {
  state: GameState;
  /** Game time of its next key press. */
  nextAt: number;
  private target: Choice | null = null;
  private seed: number;

  constructor(options: GameOptions, readonly level: BotLevel) {
    this.state = createGame(options);
    this.seed = (options.seed ^ 0x5bd1e995) >>> 0;
    this.nextAt = level.thinkMs;
  }

  receive(rows: number): void {
    this.state = receiveJunk(this.state, rows);
  }

  runTo(time: number): GameEvent[] {
    const events: GameEvent[] = [];
    while (this.state.status === 'playing' && this.nextAt <= time) {
      this.wait(this.nextAt, events);
      if (this.state.status === 'playing') this.act(events);
    }
    this.wait(time, events);
    return events;
  }

  private wait(time: number, events: GameEvent[]): void {
    if (time <= this.state.timeMs) return;
    const result = advance(this.state, time - this.state.timeMs);
    this.state = result.state;
    events.push(...result.events);
    // Gravity locked the piece before the bot finished with it.
    if (result.events.some((e) => e.type === 'lock')) this.target = null;
  }

  private act(events: GameEvent[]): void {
    let placement = this.find();
    if (!placement) {
      this.target = this.choose();
      placement = this.find();
    }
    let action: Action = 'hardDrop';
    if (this.target?.pocket) {
      action = 'pocket';
      this.target = { ...this.target, pocket: false };
    } else if (placement) {
      action = placement.path[0]!;
    }
    const result = step(this.state, action);
    this.state = result.state;
    events.push(...result.events);
    const locked = result.events.some((e) => e.type === 'lock');
    if (locked) this.target = null;
    this.nextAt += locked ? this.level.thinkMs : this.level.actionMs;
  }

  /** The route to the chosen spot, if there is still one. */
  private find(): Placement | undefined {
    if (!this.target) return undefined;
    const from = this.target.pocket ? step(this.state, 'pocket').state : this.state;
    return findPlacements(from).find((p) => p.key === this.target!.key);
  }

  private choose(): Choice | null {
    const choices = rank(this.state, this.level);
    const [roll, afterRoll] = nextRandom(this.seed);
    this.seed = afterRoll;
    if (roll >= this.level.mistakeRate) return choices[0] ?? null;
    const [index, seed] = randomInt(this.seed, Math.min(6, choices.length));
    this.seed = seed;
    return choices[index] ?? null;
  }
}
