import type { Settings } from '../settings';
import { SOUND_OPTIONS } from '../sounds';
import './SoundTab.css';

function Row(props: { name: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="sound-row">
      <span>{props.name}</span>
      <input
        type="checkbox"
        checked={props.checked}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.target.checked)}
      />
    </label>
  );
}

export function SoundTab({ settings, update }: { settings: Settings; update: (next: Settings) => void }) {
  return (
    <div className="sound-tab">
      <Row name="All sound" checked={settings.sound} onChange={(sound) => update({ ...settings, sound })} />
      {SOUND_OPTIONS.map(([id, name]) => (
        <Row
          key={id}
          name={name}
          checked={settings.sounds[id]}
          disabled={!settings.sound}
          onChange={(on) => update({ ...settings, sounds: { ...settings.sounds, [id]: on } })}
        />
      ))}
      <p>Visual setting</p>
      <Row name="Reduced effects" checked={settings.reducedEffects} onChange={(reducedEffects) => update({ ...settings, reducedEffects })} />
    </div>
  );
}
