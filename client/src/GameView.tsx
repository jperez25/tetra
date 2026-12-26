import { useEffect, useRef, useState } from 'react';
import { botLevel, Bot, VERSUS_RULES, type GameEvent } from '../../core/src';
import { Effects, PERFECT_MS } from './fx';
import { formatTime } from './format';
import type { ModeChoice, ModeDef } from './modes';
import type { ClearTheme } from './themes';
import { draw, viewHeight, viewWidth } from './render';
import { Session } from './session';
import { Sound } from './sound';
import { commandFor, isAction, load, type Settings } from './settings';

export type Mode = 'practice' | { def: ModeDef; choice: ModeChoice };
type Overlay = null | { title: string; detail?: string; paused?: boolean };

/** Sounds for what just happened on the player's board. */
function playEvents(sound: Sound, events: GameEvent[], style: ClearTheme) {
  const bombs = style === 'bombs';
  const cleared = events.some((e) => e.type === 'clear');
  for (const event of events) {
    if (event.type === 'lock') {
      sound.lock();
      if (bombs && event.tspin && !cleared) sound.tspin(0);
    } else if (event.type === 'clear') {
      if (style === 'mountain') sound.crumble(event.rows.length, event.chain);
      else if (!bombs) sound.clear(event.rows.length, event.chain);
      // With T-spin sounds off, a T-spin clear still explodes like any other row clear.
      else if (event.tspin && sound.options.tspin) sound.tspin(event.rows.length);
      else sound.explode(event.rows.length, event.chain);
    } else if (event.type === 'surge') {
      sound.surge();
      // This blast belongs to the surge, so switching surge off silences it too.
      if (bombs && sound.options.surge) sound.explode(event.cells.length, 0);
      if (style === 'mountain' && sound.options.surge) sound.crumble(event.cells.length, 0);
    }
    else if (event.type === 'perfectClear') sound.perfect();
    else if (event.type === 'junk' || event.type === 'solid') sound.junk();
  }
}

function finish(mode: Mode, session: Session): Overlay {
  if (mode !== 'practice') return mode.def.result(session.state, mode.choice.id);
  const { timeMs, rowsCleared } = session.state;
  const title = session.outcome === 'won' ? 'You win!' : 'You lose';
  return { title, detail: `${formatTime(timeMs)} · ${rowsCleared} rows` };
}

export function GameView(props: { mode: Mode; settings: Settings; onExit: () => void }) {
  const { mode, settings, onExit } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const width = viewWidth(mode === 'practice');
  const height = viewHeight(settings.gridTheme);
  const [round, setRound] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const resume = useRef(() => {});

  useEffect(() => {
    const element = canvas.current!;
    const ctx = element.getContext('2d')!;
    const ratio = window.devicePixelRatio || 1;
    // Match the backing store to the size on screen, so pebbles stay sharp.
    const fit = () => {
      const scale = ((element.clientHeight || height) / height) * ratio;
      element.width = Math.round(width * scale);
      element.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    };
    fit();
    window.addEventListener('resize', fit);
    (document.activeElement as HTMLElement | null)?.blur();

    const options = {
      seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
      variant: mode === 'practice' ? undefined : mode.choice.variant,
      rules: mode === 'practice' ? VERSUS_RULES : undefined,
    };
    // Same seed, so both sides are dealt the same pieces.
    const bot = mode === 'practice' ? new Bot(options, botLevel(settings.botLevel)) : null;
    const session = new Session(
      options,
      {
        holdDelayMs: settings.moveDelayMs,
        repeatMs: settings.moveRepeatMs,
        softDropMs: settings.softDropMs,
        rotateRepeatMs: settings.rotateRepeatMs,
      },
      performance.now(),
      1500,
      bot,
    );
    setOverlay(null);

    const look = { pieces: settings.pieceTheme, grid: settings.gridTheme };
    const fx = new Effects(settings.reducedEffects, Math.random, settings.clearTheme);
    const rivalFx = new Effects(settings.reducedEffects, Math.random, settings.clearTheme);
    const sound = new Sound(settings.sound, settings.sounds);
    // Read before this game can save over it.
    const best = mode !== 'practice' && mode.def.id === 'retro' ? load('best.retro.10x20', 0) : undefined;
    let count = 0;
    let shown = session.state;
    let ended = false;
    // The result waits for a running perfect clear celebration, so it does not cover it.
    let result: { overlay: Overlay; at: number } | null = null;
    let frame = 0;
    const loop = () => {
      const now = performance.now();
      session.update(now);
      const { board, piece, pocket, rules } = session.state;
      const events = session.drainEvents();
      fx.handle(events, board.length, now, session.state.pearls);
      rivalFx.handle(session.drainRivalEvents(), rules.height + rules.hiddenRows, now);
      playEvents(sound, events, settings.clearTheme);
      // Moves and turns raise no event, so spot them by comparing frames.
      if (pocket !== shown.pocket) sound.pocket();
      else if (!events.some((e) => e.type === 'lock') && piece !== shown.piece) {
        if (piece.rotation !== shown.piece.rotation) sound.rotate();
        else if (piece.x !== shown.piece.x) sound.move();
      }
      shown = session.state;
      const beat = Math.ceil(session.countdownMs / 500);
      if (beat !== count) {
        if (beat > 0) sound.count();
        else sound.go();
        count = beat;
      }
      fx.prune(now);
      rivalFx.prune(now);
      const { timeMs, rowsCleared, score } = session.state;
      const stats: [string, string][] = mode === 'practice'
        ? [['TIME', formatTime(timeMs)], ['ROWS', `${rowsCleared}`], ['SCORE', `${score}`]]
        : mode.def.stats(session.state);
      draw(ctx, session, fx, rivalFx, now, stats, look, best);
      if (!ended && session.outcome !== 'playing') {
        ended = true;
        result = { overlay: finish(mode, session), at: fx.perfect ? fx.perfect.born + PERFECT_MS : now };
        // A final perfect clear keeps its own jingle instead, unless that jingle is off.
        if (session.outcome !== 'won') sound.lose();
        else if (!(sound.options.perfect && events.some((e) => e.type === 'perfectClear'))) sound.win();
      }
      if (result && now >= result.at) {
        setOverlay(result.overlay);
        result = null;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    const pause = () => {
      if (ended || session.paused) return;
      session.pause(performance.now());
      setOverlay({ title: 'Paused', paused: true });
    };
    resume.current = () => {
      session.resume(performance.now());
      setOverlay(null);
    };

    // Two keys can share an action, so release it only when both are up.
    const down = new Set<string>();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const command = commandFor(settings.bindings, event.code);
      if (!command) return;
      event.preventDefault();
      // The browser's own key repeat is ignored; Repeater does the repeating.
      if (event.repeat) return;
      down.add(event.code);
      if (command === 'restart') setRound((r) => r + 1);
      else if (command === 'pause') session.paused ? resume.current() : pause();
      else if (isAction(command)) session.press(command, performance.now());
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const command = commandFor(settings.bindings, event.code);
      down.delete(event.code);
      if (!command || !isAction(command)) return;
      if (settings.bindings[command].some((code) => down.has(code))) return;
      session.release(command, performance.now());
    };
    const onBlur = () => {
      down.clear();
      pause();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    return () => {
      cancelAnimationFrame(frame);
      sound.close();
      window.removeEventListener('resize', fit);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
    };
  }, [mode, settings, round, width, height]);

  return (
    <div className="stage">
      <canvas ref={canvas} style={{ aspectRatio: `${width} / ${height}` }} />
      {overlay && (
        <div className="overlay">
          <h2>{overlay.title}</h2>
          {overlay.detail && <p>{overlay.detail}</p>}
          {overlay.paused && <button onClick={() => resume.current()}>Resume</button>}
          <button onClick={() => setRound((r) => r + 1)}>Restart</button>
          <button onClick={onExit}>Menu</button>
        </div>
      )}
    </div>
  );
}
