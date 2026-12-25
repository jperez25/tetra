import type { GameState, Variant } from '../game';

export const SURVIVAL_LEVELS = 20;
export const SURVIVAL_ROWS = SURVIVAL_LEVELS * 10;

export function survivalLevel(state: GameState): number {
  return Math.min(SURVIVAL_LEVELS, Math.floor(state.rowsCleared / 10) + 1);
}

/** From a junk row every 12 s at level 1 to one every 4 s at level 20. */
export function survivalRiseMs(state: GameState): number {
  return Math.round(12_000 - ((survivalLevel(state) - 1) * 8_000) / (SURVIVAL_LEVELS - 1));
}

export const survival: Variant = {
  goalRows: SURVIVAL_ROWS,
  rules: { gravityStepMs: 35 },
  riseMs: survivalRiseMs,
};
