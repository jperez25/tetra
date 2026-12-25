import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sound } from '../src/sound';
import { ALL_SOUNDS_ON, SOUND_OPTIONS, type SoundId } from '../src/sounds';

let started = 0;

/** Just enough of Web Audio to count the sources that get started. */
class FakeAudioContext {
  currentTime = 0;
  sampleRate = 100;
  destination = {};
  resume = async () => {};
  close = async () => {};
  createBuffer = (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
  createOscillator = () => node();
  createBufferSource = () => node();
  createGain = () => node();
  createBiquadFilter = () => node();
}

function node() {
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  return {
    frequency: param,
    gain: param,
    connect: <T>(next: T) => next,
    start: () => { started++; },
    stop() {},
  };
}

const PLAYS: Record<SoundId, ((sound: Sound) => void)[]> = {
  move: [(s) => s.move()],
  rotate: [(s) => s.rotate()],
  pocket: [(s) => s.pocket()],
  lock: [(s) => s.lock()],
  clear: [(s) => s.clear(1, 0), (s) => s.explode(4, 2), (s) => s.crumble(2, 1)],
  tspin: [(s) => s.tspin(0), (s) => s.tspin(2)],
  perfect: [(s) => s.perfect()],
  surge: [(s) => s.surge()],
  junk: [(s) => s.junk()],
  countdown: [(s) => s.count(), (s) => s.go()],
  result: [(s) => s.win(), (s) => s.lose()],
};

const heard = (sound: Sound, play: (sound: Sound) => void) => {
  started = 0;
  play(sound);
  return started > 0;
};

describe('Sound options', () => {
  beforeEach(() => vi.stubGlobal('AudioContext', FakeAudioContext));
  afterEach(() => vi.unstubAllGlobals());

  it.each(SOUND_OPTIONS)('%s switches off its own sounds and no others', (off) => {
    const sound = new Sound(true, { ...ALL_SOUNDS_ON, [off]: false });
    for (const [id] of SOUND_OPTIONS) {
      for (const play of PLAYS[id]) expect(heard(sound, play), id).toBe(id !== off);
    }
  });

  it('plays nothing when all sound is off', () => {
    const sound = new Sound(false, ALL_SOUNDS_ON);
    for (const play of Object.values(PLAYS).flat()) expect(heard(sound, play)).toBe(false);
  });
});
