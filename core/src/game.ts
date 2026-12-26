import { addJunk, addSolid, solidRows, clearFullRows, collides, emptyBoard, merge, removeBottomRows, type Board } from './board';
import { boxSize, kicks, pieceCells, PIECE_KINDS, type ActivePiece, type PieceKind, type PieceSpec, type Rotation } from './pieces';
import { randomInt } from './rng';
import { DEFAULT_RULES, type Rules } from './rules';

export const ACTIONS = ['left', 'right', 'rotateCw', 'rotateCcw', 'softDrop', 'hardDrop', 'pocket'] as const;
export type Action = (typeof ACTIONS)[number];

export type GameEvent =
  | { type: 'lock'; kind: PieceKind; cells: (readonly [number, number])[]; tspin: boolean; mini?: boolean }
  | { type: 'clear'; rows: number[]; cells: Board; chain: number; pearls: number; tspin: boolean; mini?: boolean; backToBack?: boolean }
  /** `cells` are the removed bottom rows; `below` counts solid rows left under them. */
  | { type: 'surge'; cells: Board; below?: number }
  /** Sudden death rows rose. */
  | { type: 'solid'; rows: number }
  /** A clear or Surge left the board completely empty. */
  | { type: 'perfectClear' }
  | { type: 'attack'; rows: number }
  | { type: 'junk'; rows: number }
  | { type: 'topOut' }
  | { type: 'goal' };

/** What makes one game mode differ. Hooks get a fresh copy of the state and must replace, not edit, nested values. */
export interface Variant {
  rules?: Partial<Rules>;
  goalRows?: number;
  /** Runs once, before the first piece spawns. */
  setup?(state: GameState): void;
  gravityMs?(state: GameState): number;
  /** The game ends, as a win, when this much time has passed. */
  timeLimitMs?: number;
  /** Time between junk rows that queue up on their own. */
  riseMs?(state: GameState): number;
  /** Scales the points for cleared rows. */
  scoreMultiplier?(state: GameState): number;
  /** Runs after every lock. `removed` holds the rows taken off the board by it (cleared or surged). */
  afterLock?(state: GameState, removed: Board, events: GameEvent[]): void;
  /** Replaces the row goal as the win condition. */
  isWon?(state: GameState): boolean;
}

/** One attack on its way. */
export interface Junk {
  rows: number;
  /** The game time its warning ends, after which it can land. */
  at: number;
}

export interface GameState {
  rules: Rules;
  variant: Variant | null;
  /** Numbers a variant keeps for itself. */
  data: Readonly<Record<string, number>>;
  /** Pieces locked so far; numbers each one's cells. */
  locks: number;
  /** Whether the last thing to move the active piece was a rotation. */
  rotated: boolean;
  /** Whether that rotation needed the last, longest wall kick. */
  longKick: boolean;
  /** The last clear was four rows or a T-spin, so another earns the back-to-back bonus. */
  backToBack: boolean;
  /** Row goal (20 for sprint); null means play until topping out. */
  goalRows: number | null;
  status: 'playing' | 'lost' | 'won';
  board: Board;
  piece: ActivePiece;
  queue: PieceSpec[];
  pocket: PieceSpec | null;
  pocketUsed: boolean;

  score: number;
  rowsCleared: number;
  /** -1 when no chain is running; 0 after the first clear of a chain. */
  chain: number;
  pearls: number;
  /** Incoming junk, oldest first. Each lands on the first lock that clears nothing after its warning. */
  pendingJunk: Junk[];

  timeMs: number;
  gravityTimer: number;
  lockTimer: number;
  riseTimer: number;
  lockResets: number;
  lowestY: number;

  // Separate streams: junk received must never change which pieces come next.
  pieceSeed: number;
  junkSeed: number;
}

export interface GameOptions {
  seed: number;
  goalRows?: number;
  rules?: Partial<Rules>;
  variant?: Variant;
}

export interface Result {
  state: GameState;
  events: GameEvent[];
}

export function createGame(options: GameOptions): GameState {
  const variant = options.variant ?? null;
  const rules = { ...DEFAULT_RULES, ...variant?.rules, ...options.rules };
  const state: GameState = {
    rules,
    variant,
    data: {},
    locks: 0,
    rotated: false,
    longKick: false,
    backToBack: false,
    goalRows: options.goalRows ?? variant?.goalRows ?? null,
    status: 'playing',
    board: emptyBoard(rules.width, rules.height + rules.hiddenRows),
    piece: { kind: 'O', pearl: -1, rotation: 0, x: 0, y: 0 },
    queue: [],
    pocket: null,
    pocketUsed: false,
    score: 0,
    rowsCleared: 0,
    chain: -1,
    pearls: 0,
    pendingJunk: [],
    timeMs: 0,
    gravityTimer: 0,
    lockTimer: 0,
    riseTimer: 0,
    lockResets: 0,
    lowestY: 0,
    pieceSeed: options.seed >>> 0,
    junkSeed: (options.seed ^ 0x9e3779b9) >>> 0,
  };
  variant?.setup?.(state);
  spawnNext(state, []);
  return state;
}

/** Applies one player input. Impossible moves and unknown actions change nothing. */
export function step(previous: GameState, action: Action): Result {
  const state = { ...previous };
  const events: GameEvent[] = [];
  if (state.status !== 'playing') return { state: previous, events };

  switch (action) {
    case 'left':
      shift(state, -1);
      break;
    case 'right':
      shift(state, 1);
      break;
    case 'rotateCw':
      rotate(state, 1);
      break;
    case 'rotateCcw':
      rotate(state, 3);
      break;
    case 'softDrop':
      if (fall(state)) {
        state.score += state.rules.softDropScore;
        state.gravityTimer = 0;
      }
      break;
    case 'hardDrop': {
      if (!state.rules.hardDrop) break;
      const y = ghostY(state);
      state.score += (y - state.piece.y) * state.rules.hardDropScore;
      if (y !== state.piece.y) state.rotated = false;
      state.piece = { ...state.piece, y };
      lockPiece(state, events);
      break;
    }
    case 'pocket':
      usePocket(state, events);
      break;
  }
  return { state, events };
}

/** Moves the clock forward, applying gravity and lock delay. */
export function advance(previous: GameState, ms: number): Result {
  if (!Number.isInteger(ms) || ms < 0) throw new RangeError(`ms must be a non-negative integer, got ${ms}`);
  const state = { ...previous };
  const events: GameEvent[] = [];
  let left = ms;

  while (left > 0 && state.status === 'playing') {
    const grounded = isGrounded(state);
    const timer = grounded ? state.lockTimer : state.gravityTimer;
    const limit = grounded ? state.rules.lockDelayMs : gravityInterval(state);
    const timeLimit = state.variant?.timeLimitMs ?? Infinity;
    const riseMs = state.variant?.riseMs?.(state) ?? Infinity;
    const used = Math.max(0, Math.min(left, limit - timer, timeLimit - state.timeMs, riseMs - state.riseTimer));
    left -= used;
    state.timeMs += used;

    if (state.timeMs >= timeLimit) {
      state.status = 'won';
      events.push({ type: 'goal' });
      break;
    }
    state.riseTimer += used;
    if (state.riseTimer >= riseMs) {
      // It is warned of and lands like any junk, unless cancelled first.
      state.riseTimer = 0;
      queueJunk(state, 1);
    }

    if (grounded) {
      state.gravityTimer = 0;
      state.lockTimer += used;
      if (state.lockTimer >= limit) lockPiece(state, events);
    } else {
      state.gravityTimer += used;
      if (state.gravityTimer >= limit) {
        state.gravityTimer = 0;
        fall(state);
      }
    }
  }
  return { state, events };
}

/** Queues junk sent by an opponent. */
export function receiveJunk(previous: GameState, rows: number): GameState {
  if (previous.status !== 'playing' || !Number.isInteger(rows) || rows <= 0) return previous;
  const state = { ...previous };
  queueJunk(state, rows);
  return state;
}

function queueJunk(state: GameState, rows: number): void {
  state.pendingJunk = [...state.pendingJunk, { rows, at: state.timeMs + state.rules.junkDelayMs }];
}

/** The y the active piece would land on: used for the ghost preview and hard drop. */
export function ghostY(state: GameState): number {
  let y = state.piece.y;
  while (!collides(state.board, { ...state.piece, y: y + 1 })) y++;
  return y;
}

export function nextPieces(state: GameState): PieceSpec[] {
  return state.queue.slice(0, state.rules.nextCount);
}

export function gravityInterval(state: GameState): number {
  if (state.variant?.gravityMs) return state.variant.gravityMs(state);
  const { gravityMs, gravityStepMs, minGravityMs, rowsPerLevel } = state.rules;
  const level = Math.floor(state.rowsCleared / rowsPerLevel);
  return Math.max(minGravityMs, gravityMs - level * gravityStepMs);
}

// The helpers below mutate `state`, which is always a fresh shallow copy. They
// replace nested arrays and objects instead of editing them.

function isGrounded(state: GameState): boolean {
  return collides(state.board, { ...state.piece, y: state.piece.y + 1 });
}

function fall(state: GameState): boolean {
  if (isGrounded(state)) return false;
  state.piece = { ...state.piece, y: state.piece.y + 1 };
  state.rotated = false;
  // Reaching new depth earns a fresh lock delay.
  if (state.piece.y > state.lowestY) {
    state.lowestY = state.piece.y;
    state.lockTimer = 0;
    state.lockResets = 0;
  }
  return true;
}

function shift(state: GameState, dx: number): void {
  if (tryPlace(state, { ...state.piece, x: state.piece.x + dx })) state.rotated = false;
}

function rotate(state: GameState, turns: 1 | 3): void {
  const from = state.piece.rotation;
  const to = ((from + turns) % 4) as Rotation;
  const offsets = kicks(state.piece.kind, from, to);
  for (const [i, [dx, dy]] of (state.rules.wallKicks ? offsets : offsets.slice(0, 1)).entries()) {
    const moved = { ...state.piece, rotation: to, x: state.piece.x + dx, y: state.piece.y + dy };
    if (tryPlace(state, moved)) {
      state.rotated = true;
      state.longKick = i === 4;
      return;
    }
  }
}

function tryPlace(state: GameState, piece: ActivePiece): boolean {
  if (collides(state.board, piece)) return false;
  const delaying = state.lockTimer > 0 || isGrounded(state);
  state.piece = piece;
  if (delaying && state.lockResets < state.rules.maxLockResets) {
    state.lockTimer = 0;
    state.lockResets++;
  }
  if (piece.y > state.lowestY) {
    state.lowestY = piece.y;
    state.lockTimer = 0;
    state.lockResets = 0;
  }
  return true;
}

function usePocket(state: GameState, events: GameEvent[]): void {
  if (state.pocketUsed || !state.rules.pocket) return;
  const stored = state.pocket;
  state.pocket = { kind: state.piece.kind, pearl: state.piece.pearl };
  if (stored) spawn(state, stored, events);
  else spawnNext(state, events);
  state.pocketUsed = true;
}

function spawnNext(state: GameState, events: GameEvent[]): void {
  refillQueue(state);
  const [spec, ...rest] = state.queue;
  state.queue = rest;
  refillQueue(state);
  spawn(state, spec!, events);
}

function spawn(state: GameState, spec: PieceSpec, events: GameEvent[]): void {
  const { width, hiddenRows } = state.rules;
  state.piece = {
    ...spec,
    rotation: 0,
    x: Math.floor((width - boxSize(spec.kind)) / 2),
    y: hiddenRows - 2,
  };
  state.gravityTimer = 0;
  state.lockTimer = 0;
  state.lockResets = 0;
  state.rotated = false;
  if (collides(state.board, state.piece)) lose(state, events);
  // Drop straight into view when there is room, so a new piece is never off screen.
  else for (let i = 0; i < 2 && !isGrounded(state); i++) state.piece = { ...state.piece, y: state.piece.y + 1 };
  state.lowestY = state.piece.y;
}

/** Deals pieces in shuffled bags of 7, choosing which of them carry pearls. */
function refillQueue(state: GameState): void {
  while (state.queue.length < state.rules.nextCount) {
    let seed = state.pieceSeed;
    const roll = (bound: number): number => {
      const [value, next] = randomInt(seed, bound);
      seed = next;
      return value;
    };
    const bag: PieceSpec[] = PIECE_KINDS.map((kind) => ({ kind, pearl: -1 }));
    if (state.rules.bag) {
      for (let i = bag.length - 1; i > 0; i--) {
        const j = roll(i + 1);
        [bag[i], bag[j]] = [bag[j]!, bag[i]!];
      }
    } else {
      for (let i = 0; i < bag.length; i++) bag[i] = { kind: PIECE_KINDS[roll(PIECE_KINDS.length)]!, pearl: -1 };
    }
    const plain = bag.map((_, i) => i);
    for (let n = 0; n < Math.min(state.rules.pearlsPerBag, bag.length); n++) {
      const [index] = plain.splice(roll(plain.length), 1);
      bag[index!]!.pearl = roll(4);
    }
    state.queue = [...state.queue, ...bag];
    state.pieceSeed = seed;
  }
}

function lockPiece(state: GameState, events: GameEvent[]): void {
  const { rules } = state;
  const cells = pieceCells(state.piece);
  const aboveBoard = cells.every(([, y]) => y < rules.hiddenRows);
  const spin = tSpinKind(state);
  const tspin = spin !== null;
  events.push({ type: 'lock', kind: state.piece.kind, cells, tspin, ...(spin === 'mini' && { mini: true }) });

  const cleared = clearFullRows(merge(state.board, state.piece, ++state.locks));
  state.board = cleared.board;
  const count = cleared.rows.length;
  let attack = 0;

  const multiplier = () => state.variant?.scoreMultiplier?.(state) ?? 1;
  if (count > 0) {
    state.chain++;
    state.rowsCleared += count;
    state.pearls += cleared.pearls;
    // A Mini that clears two rows counts as a full T-spin.
    const mini = spin === 'mini' && count === 1;
    const difficult = tspin || count === 4;
    const backToBack = difficult && state.backToBack;
    state.backToBack = difficult;
    const points = mini ? rules.miniScore : tspin ? rules.tSpinScore : rules.rowScore;
    const junk = mini ? rules.miniJunk : tspin ? rules.tSpinJunk : rules.rowJunk;
    state.score += (points[count]! + state.chain * rules.chainScore) * multiplier();
    attack = junk[count]! + rules.chainJunk[Math.min(state.chain, rules.chainJunk.length - 1)]!;
    // A Mini keeps the run going but earns no bonus of its own.
    if (backToBack && !mini) attack += rules.backToBackJunk;
    events.push({
      type: 'clear', rows: cleared.rows, cells: cleared.cells, chain: state.chain, pearls: cleared.pearls, tspin,
      ...(mini && { mini }), ...(backToBack && { backToBack }),
    });
  } else {
    state.chain = -1;
    if (aboveBoard) return lose(state, events);
    if (spin) state.score += (spin === 'mini' ? rules.miniScore : rules.tSpinScore)[0]! * multiplier();
  }

  const gone = [...cleared.cells];
  while (state.pearls >= rules.pearlsPerSurge) {
    state.pearls -= rules.pearlsPerSurge;
    const below = solidRows(state.board);
    const end = state.board.length - below;
    const removed = state.board.slice(end - rules.surgeRows, end);
    state.board = removeBottomRows(state.board, rules.surgeRows);
    attack += rules.surgeJunk;
    gone.push(...removed);
    events.push({ type: 'surge', cells: removed, ...(below && { below }) });
  }

  // Judged before the variant's hook, which may push new rows in.
  if (gone.length > 0 && state.board.every((row) => row.every((cell) => cell === null || cell.solid))) {
    state.score += rules.perfectClearScore;
    attack += rules.perfectClearJunk;
    events.push({ type: 'perfectClear' });
  }

  sendAttack(state, attack, events);

  state.variant?.afterLock?.(state, gone, events);
  if (state.status !== 'playing') return;

  const won = state.variant?.isWon
    ? state.variant.isWon(state)
    : state.goalRows !== null && state.rowsCleared >= state.goalRows;
  if (won) {
    state.status = 'won';
    events.push({ type: 'goal' });
    return;
  }

  if (count === 0 && !landJunk(state, events)) return lose(state, events);
  if (!landSolid(state, events)) return lose(state, events);

  state.pocketUsed = false;
  spawnNext(state, events);
}

/** The corners of the T's box on the side it points to, by rotation. */
const FRONT = [[0, 1], [1, 3], [2, 3], [0, 2]] as const;
const CORNERS = [[0, 0], [2, 0], [0, 2], [2, 2]] as const;

/**
 * What locking the active piece where it is would count as. Three-corner rule: a T rotated into
 * place with 3 of its box corners filled. It is a Mini unless both corners it points at are
 * filled, or it got there by the longest wall kick.
 */
export function tSpinKind(state: GameState): 'full' | 'mini' | null {
  const { kind, x, y, rotation } = state.piece;
  if (!state.rules.tSpins || kind !== 'T' || !state.rotated) return null;
  const filled = CORNERS.map(([dx, dy]) => state.board[y + dy]?.[x + dx] !== null);
  if (filled.filter(Boolean).length < 3) return null;
  return state.longKick || FRONT[rotation].every((corner) => filled[corner]) ? 'full' : 'mini';
}

function sendAttack(state: GameState, attack: number, events: GameEvent[]): void {
  const pending = state.pendingJunk.slice();
  // The oldest goes first, warned of or not.
  while (state.rules.junkCancels && attack > 0 && pending.length > 0) {
    const cancelled = Math.min(attack, pending[0]!.rows);
    attack -= cancelled;
    pending[0] = { ...pending[0]!, rows: pending[0]!.rows - cancelled };
    if (pending[0].rows === 0) pending.shift();
  }
  state.pendingJunk = pending;
  if (attack > 0) events.push({ type: 'attack', rows: attack });
}

/** Inserts the junk whose warning is over; each batch shares one hole. False means it overflowed. */
function landJunk(state: GameState, events: GameEvent[]): boolean {
  const due = state.pendingJunk.filter((junk) => junk.at <= state.timeMs);
  state.pendingJunk = state.pendingJunk.filter((junk) => junk.at > state.timeMs);
  for (const { rows } of due) {
    const [hole, seed] = randomInt(state.junkSeed, state.rules.width);
    state.junkSeed = seed;
    const result = addJunk(state.board, rows, hole);
    state.board = result.board;
    events.push({ type: 'junk', rows });
    if (result.overflow) return false;
  }
  return true;
}

/** Raises the sudden death rows owed by now. False means it overflowed. */
function landSolid(state: GameState, events: GameEvent[]): boolean {
  const { suddenDeathMs, suddenDeathEveryMs } = state.rules;
  if (!suddenDeathMs || state.timeMs < suddenDeathMs) return true;
  const rows = Math.floor((state.timeMs - suddenDeathMs) / suddenDeathEveryMs) + 1 - solidRows(state.board);
  if (rows <= 0) return true;
  const result = addSolid(state.board, rows);
  state.board = result.board;
  events.push({ type: 'solid', rows });
  return !result.overflow;
}

function lose(state: GameState, events: GameEvent[]): void {
  state.status = 'lost';
  events.push({ type: 'topOut' });
}
