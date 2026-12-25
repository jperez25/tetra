/** Mulberry32. The state is a plain number so it can be saved inside game state. */
export function nextRandom(state: number): [value: number, state: number] {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export function randomInt(state: number, bound: number): [value: number, state: number] {
  const [value, next] = nextRandom(state);
  return [Math.floor(value * bound), next];
}
