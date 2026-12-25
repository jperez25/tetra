import type { Variant } from '../game';

/** Clear `rows` rows as fast as possible. Gravity never speeds up, however long the run. */
export function sprint(rows: number): Variant {
  return { goalRows: rows, rules: { gravityStepMs: 0 } };
}
