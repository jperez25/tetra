import { useEffect, useState } from 'react';
import { Backdrop } from './Backdrop';
import { BOT_LEVELS, RANKS, type Difficulty } from '../../core/src';
import { GameView, type Mode } from './GameView';
import { MODES, type ModeDef } from './modes';
import { GRID_THEMES, PIECE_THEMES } from './themes';
import { COMMANDS, DEFAULT_SETTINGS, loadSettings, rebind, save, type Command, type Settings } from './settings';

const keyName = (code: string) => code.replace(/^(Shift)(Left|Right)$/, '$2 $1').replace(/^Key|^Digit/, '').replace(/^Arrow(.*)/, '$1 arrow');

/** The menus always use the Shark scene, whatever speed is picked. */
const MENU_SCENE = RANKS.findIndex((rank) => rank.name === 'Shark');

type Screen = 'home' | 'play' | 'configs' | ModeDef;

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [mode, setMode] = useState<Mode | null>(null);
  const [settings, setSettings] = useState(loadSettings);
  const [waiting, setWaiting] = useState<Command | null>(null);

  const update = (next: Settings) => {
    setSettings(next);
    save('settings', next);
  };

  // While rebinding, the next key press becomes the new key.
  useEffect(() => {
    if (!waiting) return;
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      update({ ...settings, bindings: rebind(settings.bindings, waiting, event.code) });
      setWaiting(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [waiting, settings]);

  const back = () => {
    setWaiting(null);
    setScreen('home');
  };

  // In a game the scene follows the movement speed until real ranks exist.
  const backdrop = <Backdrop rank={mode ? settings.speed : MENU_SCENE} still={settings.reducedEffects} />;
  if (mode) {
    return (
      <>
        {backdrop}
        <GameView mode={mode} settings={settings} onExit={() => { setMode(null); setScreen('home'); }} />
      </>
    );
  }

  return (
    <>
    {backdrop}
    <main>
      <h1>tetra</h1>
      {screen === 'home' && (
        <nav className="home">
          <button className="play" onClick={() => setScreen('play')}>Play</button>
          <button className="configs" onClick={() => setScreen('configs')}>Configs</button>
        </nav>
      )}

      {screen === 'play' && (
        <>
          <div className="modes">
            {MODES.map((def) => (
              <button
                key={def.id}
                className={`mode-card mode-${def.id}`}
                onClick={() => (def.choices.length === 1 ? setMode({ def, choice: def.choices[0]! }) : setScreen(def))}
              >
                <span>{def.name}<small>{def.description}</small></span>
              </button>
            ))}
          </div>

          <h2>Practice vs computer</h2>
          <p className="hint">Pick a level to start a match.</p>
          <div className="row">
            {(Object.keys(BOT_LEVELS) as Difficulty[]).map((level) => (
              <button key={level} onClick={() => { update({ ...settings, difficulty: level }); setMode('practice'); }}>
                Play {level[0]!.toUpperCase() + level.slice(1)}
              </button>
            ))}
          </div>
          <button className="back" onClick={back}>Back</button>
        </>
      )}

      {typeof screen === 'object' && (
        <section className={`mode-page mode-${screen.id}`}>
          <h2>{screen.name}</h2>
          <p className="hint">{screen.description}</p>
          <div className="row">
            {screen.choices.map((choice) => (
              <button key={choice.id} onClick={() => setMode({ def: screen, choice })}>{choice.label}</button>
            ))}
          </div>
          <button className="back" onClick={() => setScreen('play')}>Back</button>
        </section>
      )}

      {screen === 'configs' && (
        <>
          <h2>Key bindings</h2>
          <p className="hint">Click a key to change it.</p>
          <dl>
            {COMMANDS.map(([command, name]) => (
              <div key={command}>
                <dt>{name}</dt>
                <dd>
                  <button onClick={(e) => { e.currentTarget.blur(); setWaiting(command); }}>
                    {waiting === command ? 'Press a key…' : settings.bindings[command].map(keyName).join(', ') || 'none'}
                  </button>
                </dd>
              </div>
            ))}
          </dl>
          <h2>Movement speed</h2>
          <p className="hint">Ranks will unlock these later. All are open for testing. Each has its own scene.</p>
          <div className="row">
            {RANKS.map((rank, i) => (
              <button key={rank.name} aria-pressed={settings.speed === i} onClick={() => update({ ...settings, speed: i })}>
                {rank.name}
                <small>{rank.holdDelayMs} / {rank.repeatMs} ms</small>
              </button>
            ))}
          </div>
          <label>
            Soft drop: {settings.softDropMs} ms per row
            <input
              type="range" min={10} max={100} step={5} value={settings.softDropMs}
              onChange={(e) => update({ ...settings, softDropMs: Number(e.target.value) })}
            />
          </label>

          <h2>Piece theme</h2>
          <div className="row">
            {PIECE_THEMES.map(({ id, name }) => (
              <button key={id} aria-pressed={settings.pieceTheme === id} onClick={() => update({ ...settings, pieceTheme: id })}>{name}</button>
            ))}
          </div>
          <h2>Grid theme</h2>
          <div className="row">
            {GRID_THEMES.map(({ id, name }) => (
              <button key={id} aria-pressed={settings.gridTheme === id} onClick={() => update({ ...settings, gridTheme: id })}>{name}</button>
            ))}
          </div>

          <h2>Sound and effects</h2>
          <div className="row">
            <button aria-pressed={settings.sound} onClick={() => update({ ...settings, sound: !settings.sound })}>
              Sound {settings.sound ? 'on' : 'off'}
            </button>
            <button aria-pressed={settings.reducedEffects} onClick={() => update({ ...settings, reducedEffects: !settings.reducedEffects })}>
              Reduced effects {settings.reducedEffects ? 'on' : 'off'}
            </button>
          </div>
          <div className="row footer">
            <button onClick={() => update(DEFAULT_SETTINGS)}>Reset to defaults</button>
            <button onClick={back}>Back</button>
          </div>
        </>
      )}
    </main>
    </>
  );
}
