import { useState } from 'react';
import { BOT_LEVELS, type Difficulty } from '../../core/src';
import type { Mode } from './GameView';
import { MODES } from './modes';
import './play.css';

/** Planned, not built: these only say so. */
const MULTIPLAYER = [
  ['battle2', 'Battle 2P', 'Two minutes, head to head!'],
  ['arena', 'Arena', 'Play friends in real time!'],
  ['battle6', 'Battle 6P', 'Free-for-all against five!'],
  ['rally', 'Rally 8P', 'First to the goal line wins!'],
  ['sprint5', 'Sprint 5P', 'Race to clear 40 rows!'],
] as const;

export type PlayTab = 'Single player' | 'Multiplayer';

export function PlayMenu(props: {
  tab: PlayTab;
  onTab: (tab: PlayTab) => void;
  onStart: (mode: Mode) => void;
  onPractice: (level: Difficulty) => void;
}) {
  const { tab, onTab, onStart, onPractice } = props;
  const [soon, setSoon] = useState<string | null>(null);

  const tile = (id: string, name: string, description: string, start: () => void) => (
    <button className={`mode-card mode-${id}`} onClick={start}>
      <span><strong>{name}</strong><small>{description}</small></span>
    </button>
  );

  return (
    <>
      <div className="tabs" role="tablist">
        {(['Single player', 'Multiplayer'] as const).map((name) => (
          <button key={name} role="tab" aria-selected={tab === name} onClick={() => onTab(name)}>{name}</button>
        ))}
      </div>
      <div className="tab-panel play-panel" role="tabpanel">
        <div className="tiles">
          {tab === 'Single player' ? (
            <>
              {MODES.map((def) => (
                <div className="tile" key={def.id}>
                  {tile(def.id, def.name, def.description, () => onStart({ def, choice: def.choices[0]! }))}
                  {def.choices.length > 1 && (
                    <div className="tile-options">
                      {def.choices.map((choice) => (
                        <button key={choice.id} onClick={() => onStart({ def, choice })}>{choice.label}</button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <div className="tile">
                {tile('practice', 'Vs Computer', 'Practice against a bot!', () => onPractice('easy'))}
                <div className="tile-options">
                  {(Object.keys(BOT_LEVELS) as Difficulty[]).map((level) => (
                    <button key={level} onClick={() => onPractice(level)}>{level[0]!.toUpperCase() + level.slice(1)}</button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            MULTIPLAYER.map(([id, name, description]) => (
              <div className="tile" key={id}>{tile(id, name, description, () => setSoon(name))}</div>
            ))
          )}
        </div>
      </div>
      {soon && (
        <div className="popup" onClick={() => setSoon(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="soon-title">
            <h2 id="soon-title">Coming soon</h2>
            <p>{soon} is not ready yet.</p>
            <button autoFocus onClick={() => setSoon(null)}>OK</button>
          </div>
        </div>
      )}
    </>
  );
}
