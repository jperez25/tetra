import type { GameState, Variant } from '../game';

/** Frames per row at 60 fps, by level, as on 8-bit consoles. */
const FRAMES = [48, 43, 38, 33, 28, 23, 18, 13, 8, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 2];

export function retroLevel(state: GameState): number {
  return Math.floor(state.rowsCleared / 10);
}

/** 1989 rules: no pocket, hard drop, ghost, kicks or pearls, one piece of preview and pure luck. */
export const retro: Variant = {
  rules: {
    pocket: false, hardDrop: false, ghost: false, wallKicks: false, bag: false,
    nextCount: 1, pearlsPerBag: 0, lockDelayMs: 300, maxLockResets: 0,
    rowScore: [0, 40, 100, 300, 1200], chainScore: 0,
  },
  gravityMs: (state) => Math.round((FRAMES[Math.min(retroLevel(state), FRAMES.length - 1)]! * 1000) / 60),
  scoreMultiplier: (state) => retroLevel(state) + 1,
};

/** Arcade basics: hard drop and ghost, but no pocket or pearls and one piece of preview. */
export const oldSchool: Variant = { rules: { pocket: false, nextCount: 1, pearlsPerBag: 0 } };
