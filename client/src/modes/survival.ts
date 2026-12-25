import { survival, SURVIVAL_ROWS, survivalLevel, survivalRiseMs } from '../../../core/src';
import { bestScore } from './score';
import type { ModeDef } from './types';

export const survivalMode: ModeDef = {
  id: 'survival',
  name: 'Survival',
  description: 'Last 20 levels as junk rises!',
  choices: [{ id: 'default', label: 'Start', variant: survival }],
  stats: (state) => [
    ['LEVEL', `${survivalLevel(state)}`],
    ['ROWS', `${state.rowsCleared}/${SURVIVAL_ROWS}`],
    ['RISE IN', `${Math.ceil((survivalRiseMs(state) - state.riseTimer) / 1000)} s`],
  ],
  result: (state) => ({
    title: state.status === 'won' ? 'You survived!' : 'Topped out',
    detail: `Level ${survivalLevel(state)} · ${state.rowsCleared} rows · ${bestScore('survival', state.score)}`,
  }),
};
