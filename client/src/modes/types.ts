import type { GameState, Variant } from '../../../core/src';
import type { Settings } from '../settings';

export interface ModeChoice {
  /** Stable, used in saved best results. */
  id: string;
  label: string;
  variant: Variant;
}

export interface ModeDef {
  id: 'marathon' | 'sprint' | 'cheese' | 'ultra' | 'retro' | 'survival';
  name: string;
  description: string;
  /** With one choice the mode starts straight from the mode list. */
  choices: ModeChoice[];
  /** A look this mode is always played in, over the player's own choice. */
  theme?: Pick<Settings, 'pieceTheme' | 'gridTheme' | 'clearTheme'>;
  /** The three readouts beside the board, as [label, value]. Keep values short. */
  stats(state: GameState): [string, string][];
  /** Called once when the game ends (state.status is 'won' or 'lost'). Saves any best. */
  result(state: GameState, choiceId: string): { title: string; detail: string };
}
