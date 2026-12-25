import { load, save } from '../settings';

/** Saves a higher score and says how this one compares. */
export function bestScore(mode: string, score: number): string {
  const key = `best.${mode}.10x20`;
  const best = load<unknown>(key, 0);
  if (typeof best === 'number' && best >= score) return `best ${best}`;
  save(key, score);
  return 'new best!';
}
