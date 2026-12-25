import { RANKS } from '../../../core/src';
import type { Settings } from '../settings';
import './SpeedTab.css';

type Key = 'moveDelayMs' | 'moveRepeatMs' | 'softDropMs' | 'rotateRepeatMs';

const CONTROLS: { group: string; key: Key; label: string; min: number; max: number; step: number }[] = [
  { group: 'Left-right movement', key: 'moveDelayMs', label: 'DAS (Delayed Auto Shift)', min: 50, max: 300, step: 5 },
  { group: 'Left-right movement', key: 'moveRepeatMs', label: 'ARR (Auto Repeat Rate)', min: 5, max: 120, step: 5 },
  { group: 'Drop speed', key: 'softDropMs', label: 'Soft drop: time per row', min: 5, max: 100, step: 5 },
  { group: 'Rotate speed', key: 'rotateRepeatMs', label: 'Held rotate key: time between turns', min: 0, max: 300, step: 10 },
];

export function SpeedTab({ settings, update }: { settings: Settings; update: (next: Settings) => void }) {
  const selected = RANKS.findIndex(
    (rank, i) => i === settings.speed && rank.holdDelayMs === settings.moveDelayMs && rank.repeatMs === settings.moveRepeatMs,
  );
  return (
    <div className="speed-tab">
      <div className="speed-presets" role="group" aria-label="Movement presets">
        {RANKS.map((rank, i) => (
          <button
            key={rank.name}
            aria-pressed={i === selected}
            onClick={() => update({ ...settings, speed: i, moveDelayMs: rank.holdDelayMs, moveRepeatMs: rank.repeatMs })}
          >
            {rank.name}
          </button>
        ))}
      </div>
      <p className="hint">
        {selected < 0 ? <><strong>Custom</strong> movement. </> : 'Presets set left-right movement only. '}
        Lower ms is faster.
      </p>
      {CONTROLS.map(({ group, key, label, min, max, step }, i) => {
        const value = key === 'rotateRepeatMs' && settings[key] === 0 ? 'Off (one turn per press)' : `${settings[key]} ms`;
        return (
          <div key={key}>
            {group !== CONTROLS[i - 1]?.group && <h3>{group}</h3>}
            <label>
              <span>{label}</span>
              <output>{value}</output>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={settings[key]}
                aria-valuetext={value}
                onChange={(event) => update({ ...settings, [key]: Number(event.target.value) })}
              />
            </label>
          </div>
        );
      })}
    </div>
  );
}
