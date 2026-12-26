import { retro, retroLevel } from '../../../core/src';
import { bestScore } from './score';
import type { ModeDef } from './types';

export const retroMode: ModeDef = {
  id: 'retro',
  name: 'Retro 1989',
  description: 'Play it the way it was!',
  theme: { pieceTheme: 'retro', gridTheme: 'retro', clearTheme: 'retro' },
  choices: [{ id: 'default', label: 'Start', variant: retro }],
  stats: (state) => [['LEVEL', `${retroLevel(state)}`], ['ROWS', `${state.rowsCleared}`], ['SCORE', `${state.score}`]],
  result: (state) => ({
    title: 'Topped out',
    detail: `Level ${retroLevel(state)} · ${state.score} points · ${bestScore('retro', state.score)}`,
  }),
};
