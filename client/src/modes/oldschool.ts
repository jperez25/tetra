import { oldSchool } from '../../../core/src';
import { bestScore } from './score';
import type { ModeDef } from './types';

export const oldSchoolMode: ModeDef = {
  id: 'oldschool',
  name: 'Old School',
  description: 'Plain arcade action!',
  choices: [{ id: 'default', label: 'Start', variant: oldSchool }],
  stats: (state) => [
    ['LEVEL', `${Math.floor(state.rowsCleared / state.rules.rowsPerLevel) + 1}`],
    ['ROWS', `${state.rowsCleared}`],
    ['SCORE', `${state.score}`],
  ],
  result: (state) => ({
    title: 'Topped out',
    detail: `${state.rowsCleared} rows · ${state.score} points · ${bestScore('oldschool', state.score)}`,
  }),
};
