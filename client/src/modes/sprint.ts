import { sprint, type GameState } from '../../../core/src';
import { formatTime } from '../format';
import { load, save } from '../settings';
import type { ModeDef } from './types';
import './sprint.css';

const DISTANCES = [40, 100, 200];

const bestKey = (state: GameState) => `best.sprint.${state.goalRows}.${state.rules.width}x${state.rules.height}`;

/** The saved best time in ms, or null. Storage may hold anything. */
function loadBest(state: GameState): number | null {
  const best = load<unknown>(bestKey(state), null);
  return typeof best === 'number' && Number.isFinite(best) && best > 0 ? best : null;
}

/** The last clear can pass the goal, so never show more than the goal. */
const rowsDone = (state: GameState) => Math.min(state.rowsCleared, state.goalRows!);

export const sprintMode: ModeDef = {
  id: 'sprint',
  name: 'Sprint',
  description: 'Clear 40, 100 or 200 rows as fast as you can.',
  choices: DISTANCES.map((rows) => ({ id: `${rows}`, label: `${rows} rows`, variant: sprint(rows) })),
  stats: (state) => [
    ['TIME', formatTime(state.timeMs)],
    ['ROWS', `${rowsDone(state)}/${state.goalRows}`],
    ['LEFT', `${state.goalRows! - rowsDone(state)}`],
  ],
  result: (state) => {
    const best = loadBest(state);
    const bestText = best === null ? 'no best yet' : `best ${formatTime(best)}`;
    // Only a finished run has a time worth keeping.
    if (state.status !== 'won') {
      return { title: 'Topped out', detail: `${rowsDone(state)}/${state.goalRows} rows · ${bestText}` };
    }
    const time = `${state.goalRows} rows in ${formatTime(state.timeMs)}`;
    if (best !== null && best <= state.timeMs) return { title: 'Sprint complete', detail: `${time} · ${bestText}` };
    save(bestKey(state), state.timeMs);
    return { title: 'New best!', detail: best === null ? time : `${time} · was ${formatTime(best)}` };
  },
};
