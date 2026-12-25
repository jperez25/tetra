/** Ranks and the movement speed each one unlocks. Client and server share this table. */
export const RANKS = [
  { name: 'Shell', holdDelayMs: 220, repeatMs: 80 },
  { name: 'Crab', holdDelayMs: 180, repeatMs: 60 },
  { name: 'Ray', holdDelayMs: 145, repeatMs: 45 },
  { name: 'Shark', holdDelayMs: 115, repeatMs: 30 },
  { name: 'Leviathan', holdDelayMs: 90, repeatMs: 15 },
] as const;

export type Rank = (typeof RANKS)[number];
