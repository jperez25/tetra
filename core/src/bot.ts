import type { Board } from './board';
import { advance, createGame, ghostY, receiveJunk, step, tSpinKind, type Action, type GameEvent, type GameOptions, type GameState } from './game';
import { pieceCells } from './pieces';
import { nextRandom, randomInt } from './rng';

export interface BotLevel {
  /** Pieces placed per second. */
  pps: number;
  /** Chance of settling for a weaker spot. */
  mistakeRate: number;
  usesPocket: boolean;
  /** How many coming pieces it plans for. */
  depth: number;
  /** Keeps the right column empty, to clear four rows at once. */
  quads: boolean;
  /** Goes after pearls, for the Surge. */
  pearls: boolean;
  /** Cancels junk on its way, and counts it as height. */
  counters: boolean;
  /** Values clearing on several pieces in a row. */
  chains: boolean;
  /** Sets up and takes T-spins. */
  tSpins: boolean;
}

const BASE: BotLevel = {
  pps: 0.4, mistakeRate: 0.3, usesPocket: false, depth: 0,
  quads: false, pearls: false, counters: false, chains: false, tSpins: false,
};
const harder = (from: BotLevel, changes: Partial<BotLevel>): BotLevel => ({ ...from, ...changes });

const L1 = BASE;
const L2 = harder(L1, { pps: 0.55, mistakeRate: 0.22 });
const L3 = harder(L2, { pps: 0.7, mistakeRate: 0.16, usesPocket: true });
const L4 = harder(L3, { pps: 0.9, mistakeRate: 0.11 });
const L5 = harder(L4, { pps: 1.1, mistakeRate: 0.07, depth: 1 });
const L6 = harder(L5, { pps: 1.35, mistakeRate: 0.05, quads: true });
const L7 = harder(L6, { pps: 1.6, mistakeRate: 0.03, pearls: true });
const L8 = harder(L7, { pps: 1.9, mistakeRate: 0.015, counters: true, tSpins: true });
const L9 = harder(L8, { pps: 2.3, mistakeRate: 0.005, chains: true });
const L10 = harder(L9, { pps: 2.8, mistakeRate: 0, depth: 3 });

/** Level 1 first. Each keeps what the one below it knows. */
export const BOT_LEVELS: readonly BotLevel[] = [L1, L2, L3, L4, L5, L6, L7, L8, L9, L10];

/** The level numbered `level`, from 1, held within the range there is. */
export function botLevel(level: number): BotLevel {
  return BOT_LEVELS[Math.max(1, Math.min(BOT_LEVELS.length, Math.round(level) || 1)) - 1]!;
}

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
  const id = (node: GameState) => {
    const { x, y, rotation } = node.piece;
    return `${x},${y},${rotation},${node.piece.kind === 'T' && node.rotated ? tSpinKind(node) : ''}`;
  };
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
    // Falling undoes a spin, so only a T already resting there keeps one.
    const spin = y === node.state.piece.y ? tSpinKind(node.state) : null;
    const spot = `${x},${y},${rotation},${spin ?? ''}`;
    if (!judged.has(spot)) {
      judged.add(spot);
      const landed = pieceCells({ ...node.state.piece, y });
      // The pearl's position is part of the result, so it is part of the key.
      const pearl = landed[node.state.piece.pearl];
      const key = `${landed.map(String).sort().join(';')}|${pearl ?? ''}|${spin ?? ''}`;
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

/** The column a quad builder leaves empty. */
const WELL = 9;
/** Above this many rows, stop building and just clear. */
const SAFE_HEIGHT = 8;

function shape(board: Board, skip = -1): { height: number; tallest: number; holes: number; bumps: number } {
  const heights = board[0]!.map((_, x) => {
    const top = board.findIndex((row) => row[x]);
    return top < 0 ? 0 : board.length - top;
  });
  let holes = 0;
  heights.forEach((h, x) => {
    for (let y = board.length - h; y < board.length; y++) if (!board[y]![x]) holes++;
  });
  const level = heights.filter((_, x) => x !== skip);
  return {
    height: heights.reduce((a, b) => a + b, 0),
    tallest: Math.max(...heights),
    holes,
    bumps: level.slice(1).reduce((sum, h, i) => sum + Math.abs(h - level[i]!), 0),
  };
}

/**
 * How many rows the best waiting T-spin slot would clear: a T shaped gap, pointing down, with
 * one overhang to spin under.
 */
export function tSlot(board: Board): number {
  const width = board[0]!.length;
  let best = 0;
  for (let y = 1; y < board.length - 2; y++) {
    const [top, middle, bottom] = [board[y]!, board[y + 1]!, board[y + 2]!];
    for (let x = 0; x + 2 < width; x++) {
      if (middle[x] || middle[x + 1] || middle[x + 2] || bottom[x + 1] || top[x + 1]) continue;
      if (!bottom[x] || !bottom[x + 2] || !top[x] === !top[x + 2]) continue;
      // The way in, beside the overhang, has to be open from above.
      const way = top[x] ? x + 2 : x;
      if (board.slice(0, y).some((row) => row[way] || row[x + 1])) continue;
      const rows = Number(middle.filter(Boolean).length === width - 3) + Number(bottom.filter(Boolean).length === width - 1);
      best = Math.max(best, rows);
    }
  }
  return best;
}

const junkRows = ({ pendingJunk }: GameState) => pendingJunk.reduce((sum, junk) => sum + junk.rows, 0);

interface Outcome {
  /** Worth of what this drop did. */
  reward: number;
  after: GameState;
}

/** Drops the piece and scores what happened. */
function drop(placement: Placement, level: BotLevel): Outcome {
  const before = placement.from;
  const { state: after, events } = step(before, 'hardDrop');
  if (after.status === 'lost') return { reward: -1e9, after };
  // Building only pays while there is room to build in.
  const building = level.quads && !before.pendingJunk.length && shape(before.board).tallest <= SAFE_HEIGHT;
  const waiting = junkRows(before);
  let reward = 0;
  let spun = false;
  for (const event of events) {
    if (event.type === 'clear') {
      const rows = event.rows.length;
      spun = event.tspin;
      reward += (level.pearls ? 0.9 : 0.3) * event.pearls;
      if (level.chains) reward += 0.4 * event.chain;
      if (!building) reward += 0.76 * rows;
      else if (rows === 4) reward += 5;
      else if (event.tspin && level.tSpins) reward += 3 * rows;
      // A small clear spends rows that could have been part of a big one.
      else reward -= 1.5;
    } else if (event.type === 'attack') reward += (building ? 1 : 0.5) * event.rows;
  }
  if (level.counters) reward += Math.max(0, waiting - junkRows(after));
  // Hold on to a T while there is a slot it could use later.
  if (level.tSpins && building && before.piece.kind === 'T' && !spun && tSlot(before.board) > 0) reward -= 1;
  return { reward, after };
}

/** How good a board is to be left with. */
function standing({ board, pendingJunk, rules, backToBack }: GameState, level: BotLevel): number {
  const plain = shape(board);
  const incoming = level.counters ? pendingJunk.reduce((sum, junk) => sum + junk.rows, 0) : 0;
  const building = level.quads && !pendingJunk.length && plain.tallest <= SAFE_HEIGHT;
  const { height, tallest, holes, bumps } = building ? shape(board, WELL) : plain;
  // Start worrying when fewer than 6 rows of headroom remain.
  const danger = Math.max(0, tallest + incoming - (rules.height - 6));
  let value = -(building ? 0.2 : 0.51) * height - (building ? 1.6 : 0.9) * holes - 0.18 * bumps - 1.5 * danger;
  if (building) {
    value -= 0.9 * board.filter((row) => row[WELL]).length;
    if (backToBack) value += 1;
  }
  if (level.tSpins && plain.tallest <= SAFE_HEIGHT) {
    const rows = tSlot(board);
    // The overhang counts as a hole above, so give that back and more.
    if (rows > 0) value += (building ? 1.6 : 0.9) + 1.5 * rows;
  }
  return value;
}

interface Choice {
  key: string;
  value: number;
  pocket: boolean;
}

interface Line extends Choice {
  /** Rewards collected along the way. */
  reward: number;
  after: GameState;
}

/** How many of the best lines are followed to the next piece. */
const BEAM = 6;

function rank(state: GameState, level: BotLevel): Choice[] {
  const options = [{ state, pocket: false }];
  if (level.usesPocket && !state.pocketUsed) {
    const swapped = step(state, 'pocket').state;
    if (swapped.status === 'playing') options.push({ state: swapped, pocket: true });
  }
  const best = (a: Line, b: Line) => b.value - a.value;
  const extend = (from: GameState, key: string, pocket: boolean, earned: number): Line[] =>
    findPlacements(from).map((placement) => {
      const { reward, after } = drop(placement, level);
      const total = earned + reward;
      const value = after.status === 'lost' ? total : total + standing(after, level);
      return { key: key || placement.key, pocket, reward: total, after, value };
    });
  const first = options
    .flatMap((o) => findPlacements(o.state).map((placement) => {
      const { reward, after } = drop(placement, level);
      const value = after.status === 'lost' ? reward : reward + standing(after, level);
      return { key: placement.key, pocket: o.pocket, reward, after, value };
    }))
    .sort(best);
  if (!level.depth) return first;
  let lines: Line[] = first.slice(0, BEAM);
  for (let ply = 0; ply < level.depth; ply++) {
    lines = lines
      .flatMap((line) => (line.after.status === 'playing' ? extend(line.after, line.key, line.pocket, line.reward) : [line]))
      .sort(best)
      .slice(0, BEAM);
  }
  // One entry for each first move, so a mistake still picks a different one.
  const seen = new Set<string>();
  const planned = lines.filter((line) => !seen.has(`${line.pocket}${line.key}`) && seen.add(`${line.pocket}${line.key}`));
  return [...planned, ...first.filter((line) => !seen.has(`${line.pocket}${line.key}`))];
}

/** Share of the time for a piece spent looking before the first key press. */
const THINK = 0.35;

/** A computer player with its own game. Drive it with `runTo` on the match clock. */
export class Bot {
  state: GameState;
  /** Game time of its next key press. */
  nextAt: number;
  private target: Choice | null = null;
  private seed: number;
  /** When the piece in play should be down. */
  private due: number;

  constructor(options: GameOptions, readonly level: BotLevel) {
    this.state = createGame(options);
    this.seed = (options.seed ^ 0x5bd1e995) >>> 0;
    this.due = 1000 / level.pps;
    this.nextAt = Math.round(this.due * THINK);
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
    if (result.events.some((e) => e.type === 'lock')) this.settle(time);
  }

  /** Starts the clock on the next piece. */
  private settle(now: number): void {
    this.target = null;
    this.due = now + 1000 / this.level.pps;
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
    if (result.events.some((e) => e.type === 'lock')) {
      this.settle(this.nextAt);
      this.nextAt += Math.round((1000 / this.level.pps) * THINK);
      return;
    }
    // Spreads the presses left over the time left.
    const presses = Math.max(1, (placement?.path.length ?? 1) - 1);
    this.nextAt += Math.max(10, Math.round((this.due - this.nextAt) / presses));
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
