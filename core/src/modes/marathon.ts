import type { GameState, Variant } from '../game';

/** Ms per row, indexed by level - 1. */
export const MARATHON_GRAVITY_MS: readonly number[] = [
  900, 800, 710, 620, 540, 470, 400, 340, 290, 245,
  205, 170, 140, 115, 95, 75, 60, 45, 30, 17,
];

export const MARATHON_ROWS_PER_LEVEL = 10;

/** The last level is endurance: its speed stays until topping out. */
export const MARATHON_MAX_LEVEL = MARATHON_GRAVITY_MS.length;

export function marathonLevel(state: GameState): number {
  return Math.min(MARATHON_MAX_LEVEL, Math.floor(state.rowsCleared / MARATHON_ROWS_PER_LEVEL) + 1);
}

// No row goal and no win condition, so the game only ends by topping out.
export const marathon: Variant = {
  gravityMs: (state) => MARATHON_GRAVITY_MS[marathonLevel(state) - 1]!,
};
