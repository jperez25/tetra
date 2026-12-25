import { marathon, MARATHON_MAX_LEVEL, marathonLevel } from '../../../core/src';
import { load, save } from '../settings';
import type { ModeDef } from './types';
import './marathon.css';

const BEST_KEY = 'best.marathon.10x20';

export const marathonMode: ModeDef = {
  id: 'marathon',
  name: 'Marathon',
  description: '20 levels, 10 rows each, then endurance',
  choices: [{ id: 'default', label: 'Start', variant: marathon }],
  stats: (state) => {
    const level = marathonLevel(state);
    return [
      level === MARATHON_MAX_LEVEL ? ['ENDURANCE', `LV ${level}`] : ['LEVEL', `${level}`],
      ['ROWS', `${state.rowsCleared}`],
      ['SCORE', `${state.score}`],
    ];
  },
  result: (state) => {
    const level = marathonLevel(state);
    const best = load<number>(BEST_KEY, 0);
    const isBest = state.score > best;
    if (isBest) save(BEST_KEY, state.score);
    const reached = level === MARATHON_MAX_LEVEL ? `Level ${level} (endurance)` : `Level ${level}`;
    return {
      title: 'Topped out',
      detail: `${reached} · ${state.rowsCleared} rows · ${state.score} points · ${isBest ? 'New best!' : `Best ${best}`}`,
    };
  },
};
