import { useEffect, useMemo, useState } from 'react';
import { Backdrop } from './Backdrop';
import { RANKS } from '../../core/src';
import { GameView, type Mode } from './GameView';
import { PlayMenu, type PlayTab } from './PlayMenu';
import { SoundTab } from './config/SoundTab';
import { SpeedTab } from './config/SpeedTab';
import { ThemesTab } from './config/ThemesTab';
import { COMMANDS, DEFAULT_SETTINGS, loadSettings, rebind, save, type Command, type Settings } from './settings';

const keyName = (code: string) => code.replace(/^(Shift)(Left|Right)$/, '$2 $1').replace(/^Key|^Digit/, '').replace(/^Arrow(.*)/, '$1 arrow');

/** The menus always use the Shark scene, whatever speed is picked. */
const MENU_SCENE = RANKS.findIndex((rank) => rank.name === 'Shark');

type Screen = 'home' | 'play' | 'configs';

const TABS = ['Key bindings', 'Movement speed', 'Themes', 'Sound'] as const;

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [mode, setMode] = useState<Mode | null>(null);
  const [settings, setSettings] = useState(loadSettings);
  const [playTab, setPlayTab] = useState<PlayTab>('Single player');
  const [waiting, setWaiting] = useState<Command | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>('Key bindings');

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

  // Some modes bring their own look. Kept stable, as a new object would restart the game.
  const theme = mode && mode !== 'practice' ? mode.def.theme : undefined;
  const played = useMemo(() => ({ ...settings, ...theme }), [settings, theme]);

  const back = () => {
    setWaiting(null);
    setScreen('home');
  };

  // In a game the scene follows the movement speed until real ranks exist.
  const backdrop = (
    <Backdrop
      rank={mode ? settings.speed : MENU_SCENE}
      grid={mode ? played.gridTheme : undefined}
      still={settings.reducedEffects}
    />
  );
  if (mode) {
    return (
      <>
        {backdrop}
        <GameView mode={mode} settings={played} onExit={() => { setMode(null); setScreen('home'); }} />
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
          <button className="top-left" onClick={back}>← Back</button>
          <PlayMenu
            tab={playTab}
            onTab={setPlayTab}
            onStart={setMode}
            botLevel={settings.botLevel}
            onPractice={(botLevel) => { update({ ...settings, botLevel }); setMode('practice'); }}
          />
        </>
      )}

      {screen === 'configs' && (
        <>
          <button className="top-left" onClick={back}>← Back</button>
          <div className="tabs" role="tablist">
            {TABS.map((name) => (
              <button key={name} role="tab" aria-selected={tab === name} onClick={() => { setWaiting(null); setTab(name); }}>{name}</button>
            ))}
          </div>
          {/* A fixed height, so the menu does not resize between tabs. */}
          <div className="tab-panel" role="tabpanel">

            {tab === 'Key bindings' && (
              <>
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
              </>
            )}

            {tab === 'Movement speed' && <SpeedTab settings={settings} update={update} />}
          {tab === 'Themes' && <ThemesTab settings={settings} update={update} />}
          {tab === 'Sound' && <SoundTab settings={settings} update={update} />}
          </div>
          <button className="footer" onClick={() => { setWaiting(null); update(DEFAULT_SETTINGS); }}>Reset all to defaults</button>
        </>
      )}
    </main>
    </>
  );
}
