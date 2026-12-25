import { ultra, ULTRA_MS } from '../../../core/src';
import { formatTime } from '../format';
import { bestScore } from './score';
import type { ModeDef } from './types';

export const ultraMode: ModeDef = {
  id: 'ultra',
  name: 'Ultra',
  description: 'Score all you can in 2 minutes!',
  choices: [{ id: 'default', label: 'Start', variant: ultra }],
  stats: (state) => [
    ['TIME LEFT', formatTime(ULTRA_MS - state.timeMs)],
    ['ROWS', `${state.rowsCleared}`],
    ['SCORE', `${state.score}`],
  ],
  result: (state) => ({
    title: state.status === 'won' ? 'Time!' : 'Topped out',
    // Only a full two minutes counts towards the best.
    detail: `${state.score} points${state.status === 'won' ? ` · ${bestScore('ultra', state.score)}` : ''}`,
  }),
};
