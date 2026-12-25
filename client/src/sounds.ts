/** Every sound that can be switched off on its own. */
export const SOUND_OPTIONS = [
  ['move', 'Move'],
  ['rotate', 'Rotate'],
  ['pocket', 'Pocket'],
  ['lock', 'Piece lands'],
  ['clear', 'Row clear'],
  ['tspin', 'T-spin'],
  ['perfect', 'Perfect clear'],
  ['surge', 'Surge'],
  ['junk', 'Incoming junk'],
  ['countdown', 'Countdown'],
  ['result', 'Win and lose'],
] as const;

export type SoundId = (typeof SOUND_OPTIONS)[number][0];
export type SoundSettings = Record<SoundId, boolean>;

export const ALL_SOUNDS_ON = Object.fromEntries(SOUND_OPTIONS.map(([id]) => [id, true])) as SoundSettings;
