import { cheese } from '../../../core/src';
import { formatTime } from '../format';
import { load, save } from '../settings';
import type { ModeChoice, ModeDef } from './types';
import './cheese.css';

const choice = (start: number, target: number): ModeChoice => ({
  id: `${start}-${target}`,
  label: `${start} high, clear ${target}`,
  variant: cheese(start, target),
});

export const cheeseMode: ModeDef = {
  id: 'cheese',
  name: 'Cheese',
  description: 'Dig through rows full of holes.',
  choices: [choice(5, 20), choice(10, 20), choice(5, 40), choice(10, 40)],
  stats: (state) => [
    ['TIME', formatTime(state.timeMs)],
    ['CHEESE', `${state.data.left}`],
    ['PIECES', `${state.data.pieces}`],
  ],
  result: (state, choiceId) => {
    const key = `cheese.best.${choiceId}`;
    const stored = load<unknown>(key, null);
    const best = typeof stored === 'number' ? stored : null;
    const bestText = best === null ? '' : ` · Best ${formatTime(best)}`;
    if (state.status !== 'won') return { title: 'Topped out', detail: `${state.data.left} cheese left${bestText}` };
    const time = formatTime(state.timeMs);
    if (best !== null && state.timeMs >= best) return { title: 'Cheese cleared!', detail: `${time}${bestText}` };
    save(key, state.timeMs);
    return { title: 'Cheese cleared!', detail: `${time} · New best` };
  },
};
