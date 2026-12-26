import { ALL_SOUNDS_ON, type SoundSettings } from './sounds';
import { CLEAR_THEMES, GRID_THEMES, PIECE_THEMES, type ClearTheme, type GridTheme, type PieceTheme } from './themes';
import { ACTIONS, BOT_LEVELS, RANKS, type Action } from '../../core/src';

export type Command = Action | 'pause' | 'restart';
export type Bindings = Record<Command, string[]>;

export const COMMANDS: [Command, string][] = [
  ['left', 'Move left'],
  ['right', 'Move right'],
  ['softDrop', 'Soft drop'],
  ['hardDrop', 'Hard drop'],
  ['rotateCw', 'Rotate clockwise'],
  ['rotateCcw', 'Rotate counter-clockwise'],
  ['pocket', 'Pocket'],
  ['pause', 'Pause'],
  ['restart', 'Restart'],
];

export const DEFAULT_BINDINGS: Bindings = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  softDrop: ['ArrowDown'],
  hardDrop: ['Space'],
  rotateCw: ['ArrowUp', 'KeyX'],
  rotateCcw: ['KeyZ'],
  pocket: ['KeyC', 'ShiftLeft'],
  pause: ['Escape', 'KeyP'],
  restart: ['KeyR'],
};

export interface Settings {
  bindings: Bindings;
  /** Index into RANKS. A free choice until ranks exist. */
  speed: number;
  softDropMs: number;
  /** How long left/right is held before it repeats, then the time between repeats. */
  moveDelayMs: number;
  moveRepeatMs: number;
  /** Time between turns while a rotate key is held. 0 = one turn per press. */
  rotateRepeatMs: number;
  /** Which sounds play while `sound` is on. */
  sounds: SoundSettings;
  /** The computer opponent, from 1 up. */
  botLevel: number;
  sound: boolean;
  reducedEffects: boolean;
  pieceTheme: PieceTheme;
  gridTheme: GridTheme;
  /** How cleared rows go. */
  clearTheme: ClearTheme;
}

export const DEFAULT_SETTINGS: Settings = { bindings: DEFAULT_BINDINGS, speed: 0, softDropMs: 35, botLevel: 1,
  moveDelayMs: RANKS[0].holdDelayMs,
  moveRepeatMs: RANKS[0].repeatMs,
  rotateRepeatMs: 0,
  sounds: ALL_SOUNDS_ON,
  sound: true,
  pieceTheme: 'classic',
  gridTheme: 'reef',
  clearTheme: 'bubbles',
  // Start calm for people who have asked their system for less motion.
  reducedEffects: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
};

export function commandFor(bindings: Bindings, code: string): Command | undefined {
  return COMMANDS.find(([command]) => bindings[command].includes(code))?.[0];
}

export function isAction(command: Command): command is Action {
  return (ACTIONS as readonly string[]).includes(command);
}

/** Gives `code` to one command only. */
export function rebind(bindings: Bindings, command: Command, code: string): Bindings {
  const next = { ...bindings };
  for (const [other] of COMMANDS) next[other] = next[other].filter((c) => c !== code);
  next[command] = [code];
  return next;
}

// Storage can be unavailable or hold junk; the game must still start.
export function load<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(`tetra.${key}`);
    return stored === null ? fallback : (JSON.parse(stored) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(`tetra.${key}`, JSON.stringify(value));
  } catch {
    // Settings simply will not persist.
  }
}

export function loadSettings(): Settings {
  const stored = load<Partial<Settings>>('settings', {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    bindings: { ...DEFAULT_BINDINGS, ...stored.bindings },
    botLevel: Number.isInteger(stored.botLevel) && stored.botLevel! >= 1 && stored.botLevel! <= BOT_LEVELS.length
      ? stored.botLevel!
      : 1,
    pieceTheme: PIECE_THEMES.some((t) => t.id === stored.pieceTheme) ? stored.pieceTheme! : 'classic',
    gridTheme: GRID_THEMES.some((t) => t.id === stored.gridTheme) ? stored.gridTheme! : 'reef',
    // Before this was its own choice, the Bombs pieces brought the explosions.
    clearTheme: CLEAR_THEMES.some((t) => t.id === stored.clearTheme)
      ? stored.clearTheme!
      : stored.pieceTheme === 'bomb' ? 'bombs' : 'bubbles',
    // Settings saved before these existed take them from the chosen speed.
    moveDelayMs: stored.moveDelayMs ?? (RANKS[stored.speed ?? 0] ?? RANKS[0]).holdDelayMs,
    moveRepeatMs: stored.moveRepeatMs ?? (RANKS[stored.speed ?? 0] ?? RANKS[0]).repeatMs,
    sounds: { ...ALL_SOUNDS_ON, ...stored.sounds },
    speed: RANKS[stored.speed ?? 0] ? (stored.speed ?? 0) : 0,
  };
}
