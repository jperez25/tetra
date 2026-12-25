import type { Variant } from '../game';

export const ULTRA_MS = 120_000;

/** Two minutes to score as much as possible, at a steady speed. */
export const ultra: Variant = { timeLimitMs: ULTRA_MS, rules: { gravityStepMs: 0 } };
