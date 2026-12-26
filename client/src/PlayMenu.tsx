import { useEffect, useState } from 'react';
import { BOT_LEVELS } from '../../core/src';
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

/** A single player mode waiting for the player to confirm it. */
interface Pending {
  name: string;
  description: string;
  /** With more than one, the pop-up asks which to play. */
  options: { id: string; label: string; start: () => void }[];
  /** Asks for the computer's level on a slider, in place of options. */
  level?: (level: number) => void;
}

export function PlayMenu(props: {
  tab: PlayTab;
  onTab: (tab: PlayTab) => void;
  onStart: (mode: Mode) => void;
  /** The level played last, where the slider starts. */
  botLevel: number;
  onPractice: (level: number) => void;
}) {
  const { tab, onTab, onStart, botLevel, onPractice } = props;
  const [soon, setSoon] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [picked, setPicked] = useState('');
  const [level, setLevel] = useState(botLevel);

  const ask = (next: Pending) => {
    setPending(next);
    setPicked(next.options[0]?.id ?? '');
    setLevel(botLevel);
  };

  const close = () => {
    setSoon(null);
    setPending(null);
  };

  useEffect(() => {
    if (!soon && !pending) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [soon, pending]);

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
                  {tile(def.id, def.name, def.description, () => ask({
                    name: def.name,
                    description: def.description,
                    options: def.choices.map((choice) => ({ id: choice.id, label: choice.label, start: () => onStart({ def, choice }) })),
                  }))}
                </div>
              ))}
              <div className="tile">
                {tile('practice', 'Vs Computer', 'Practice against a bot!', () => ask({
                  name: 'Vs Computer',
                  description: 'Practice against a bot!',
                  options: [],
                  level: onPractice,
                }))}
              </div>
            </>
          ) : (
            MULTIPLAYER.map(([id, name, description]) => (
              <div className="tile" key={id}>{tile(id, name, description, () => setSoon(name))}</div>
            ))
          )}
        </div>
      </div>
      {pending && (
        <div className="popup" onClick={close}>
          <div role="dialog" aria-modal="true" aria-labelledby="start-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="start-title">{pending.name}</h2>
            <p>{pending.description}</p>
            {pending.options.length > 1 && (
              <div className="row" role="group" aria-label="Options">
                {pending.options.map((option) => (
                  <button key={option.id} aria-pressed={option.id === picked} onClick={() => setPicked(option.id)}>{option.label}</button>
                ))}
              </div>
            )}
            {pending.level && (
              <div className="level-picker">
                <label htmlFor="bot-level">Level {level}</label>
                <input
                  id="bot-level" type="range" min={1} max={BOT_LEVELS.length} value={level}
                  onChange={(e) => setLevel(Number(e.target.value))}
                />
              </div>
            )}
            <div className="row popup-actions">
              <button onClick={close}>Cancel</button>
              <button className="start" autoFocus onClick={() => {
                if (pending.level) pending.level(level);
                else pending.options.find((option) => option.id === picked)!.start();
              }}>Start</button>
            </div>
          </div>
        </div>
      )}
      {soon && (
        <div className="popup" onClick={close}>
          <div role="dialog" aria-modal="true" aria-labelledby="soon-title">
            <h2 id="soon-title">Coming soon</h2>
            <p>{soon} is not ready yet.</p>
            <button autoFocus onClick={close}>OK</button>
          </div>
        </div>
      )}
    </>
  );
}
