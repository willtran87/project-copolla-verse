// pokeredCryData.js & pokeredMusicData.js are dynamically imported by ensureMusicDataLoaded()
// so both stay out of the boot module graph.

import { installMethods } from './audio/installMethods.js';
import { SoundEngineSfxMethods } from './audio/sfx.js';
import { SoundEngineSynthMethods } from './audio/synth.js';

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const PULSE_HARMONICS = 24;

export function buildPulseWaveData(duty, harmonics = PULSE_HARMONICS) {
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  real[0] = 0;
  imag[0] = 0;
  for (let n = 1; n <= harmonics; n++) {
    real[n] = 0;
    imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  }
  return { real, imag };
}

const GB_FPS = 59.7275;

function compilePokeredTrack({
  tempo,
  gcdSpeed,
  loopTick = 0,
  noLoop = false,
  drumGain = 0.95,
  channels,
  drums = null,
}) {
  const stepSec = (gcdSpeed * tempo) / (256 * GB_FPS);
  const loopStart = Math.round(loopTick / gcdSpeed);
  const expandNotes = (events) => {
    const out = [];
    for (let i = 0; i < events.length; i++) {
      const [val, ticks] = events[i];
      const steps = Math.max(1, Math.round(ticks / gcdSpeed));
      if (val > 0) {
        out.push(val);
        for (let s = 1; s < steps; s++) out.push('-');
      } else {
        for (let s = 0; s < steps; s++) out.push(0);
      }
    }
    return out;
  };
  const expandDrums = (events) => {
    const out = [];
    for (let i = 0; i < events.length; i++) {
      const [sym, ticks] = events[i];
      const steps = Math.max(1, Math.round(ticks / gcdSpeed));
      out.push(sym || 0);
      for (let s = 1; s < steps; s++) out.push(0);
    }
    return out;
  };
  return {
    stepSec,
    loopStart,
    noLoop,
    drumGain,
    channels: channels.map((ch) => ({
      inst: ch.inst,
      gain: ch.gain,
      ...(ch.gate !== undefined ? { gate: ch.gate } : {}),
      notes: expandNotes(ch.events),
    })),
    drums: drums ? expandDrums(drums) : null,
  };
}

// Multi-channel GBA MP2K / Sappy style sequences.
// Note encoding: MIDI integer (>0) = note on, 0 or null = rest, '-' or <0 = sustain previous note.
const TRACKS = {
  // 0. Intro Battle Theme (verbatim pret/pokered audio/music/introbattle.asm, tempo 98, 304 steps, non-looping)
  intro: compilePokeredTrack({
    tempo: 98,
    gcdSpeed: 6,
    loopTick: 0,
    noLoop: true,
    drumGain: 0.96,
    channels: [
      {
        inst: 'pulse50',
        gain: 0.072,
        events: [[0,96],[57,24],[57,24],[62,48],[57,24],[57,24],[63,48],[57,24],[57,24],[62,48],[57,24],[57,24],[58,48],[57,24],[57,24],[62,48],[57,24],[57,24],[67,48],[69,96],[57,96],[65,96],[53,96],[57,24],[57,24],[62,48],[57,24],[57,24],[63,48],[57,24],[57,24],[65,48],[57,24],[57,24],[67,48],[66,192],[74,192]],
      },
      {
        inst: 'brass',
        gain: 0.095,
        events: [[0,96],[62,24],[62,24],[69,48],[62,24],[62,24],[70,48],[62,24],[62,24],[69,48],[62,24],[62,24],[61,48],[62,24],[62,24],[69,48],[62,24],[62,24],[73,48],[74,96],[62,96],[72,96],[60,96],[62,24],[62,24],[69,48],[62,24],[62,24],[70,48],[62,24],[62,24],[72,48],[62,24],[62,24],[73,48],[74,192],[86,192]],
      },
      {
        inst: 'gbaBass',
        gain: 0.105,
        events: [[0,96],[62,12],[0,12],[62,12],[0,12],[69,48],[62,12],[0,12],[62,12],[0,12],[69,48],[62,12],[0,12],[62,12],[0,12],[69,48],[62,12],[0,12],[62,12],[0,12],[66,48],[62,12],[0,12],[62,12],[0,12],[69,48],[62,12],[0,12],[62,12],[0,12],[70,48],[69,96],[62,96],[70,96],[62,96],[62,12],[0,12],[62,12],[0,12],[69,48],[62,12],[0,12],[62,12],[0,12],[69,48],[62,12],[0,12],[62,12],[0,12],[70,48],[62,12],[0,12],[62,12],[0,12],[70,48],[69,192],[62,12],[0,180]],
      },
    ],
    drums: [['L',6],['L',6],['L',6],['L',6],['M',6],['L',6],['M',6],['L',6],['M',6],['L',6],['M',6],['M',6],['M',6],['M',6],['S',6],['S',6],['S',24],['S',24],['L',6],['L',6],['L',6],['L',6],['M',6],['M',6],['M',6],['M',6],['S',24],['S',24],['S',48],['S',24],['S',24],['S',48],['S',24],['S',24],['L',6],['L',6],['L',6],['L',6],['M',6],['M',6],['M',6],['M',6],['S',24],['S',24],['S',48],['S',24],['S',24],['S',24],['L',6],['L',6],['M',6],['M',6],['S',96],['S',96],['S',96],['L',6],['L',6],['L',6],['L',6],['M',6],['L',6],['M',6],['L',6],['M',6],['M',6],['M',6],['M',6],['S',6],['S',6],['S',6],['S',6],['S',24],['S',24],['S',48],['S',24],['S',24],['L',6],['L',6],['L',6],['L',6],['M',6],['M',6],['M',6],['M',6],['S',24],['S',24],['S',48],['S',24],['S',48],['S',24],['S',96],['S',96],['S',12],[0,96],[0,84]],
  }),

  // 1. Title Theme (verbatim pret/pokered audio/music/titlescreen.asm, tempo 144, 2520 steps, loopStart 216)
  title: compilePokeredTrack({
    tempo: 144,
    gcdSpeed: 2,
    loopTick: 432,
    drumGain: 0.95,
    channels: [
      {
        inst: 'pulse50',
        gain: 0.068,
        events: [[52,12],[55,12],[59,12],[62,12],[55,48],[55,72],[55,12],[55,12],[55,48],[55,48],[55,48],[57,16],[57,16],[57,16],[57,16],[57,16],[54,16],[62,72],[59,24],[62,96],[60,72],[65,72],[60,48],[62,96],[65,72],[64,12],[63,12],[62,96],[60,32],[59,32],[60,32],[62,72],[59,24],[62,96],[60,96],[64,32],[64,32],[60,32],[59,96],[65,32],[64,32],[60,32],[62,120],[59,24],[60,24],[62,24],[62,72],[59,24],[62,96],[60,72],[65,72],[60,48],[62,96],[65,72],[64,12],[63,12],[62,96],[60,32],[59,32],[60,32],[62,72],[59,24],[62,96],[60,72],[60,72],[64,48],[62,72],[65,24],[67,24],[62,48],[67,24],[67,72],[69,48],[65,24],[69,24],[72,24],[62,144],[64,48],[65,96],[67,48],[65,48],[64,144],[65,48],[67,96],[72,48],[73,48],[74,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[72,32],[72,32],[73,32],[74,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[50,12],[0,12],[50,12],[50,12],[64,32],[64,32],[61,32]],
      },
      {
        inst: 'brass',
        gain: 0.1,
        events: [[55,12],[59,12],[62,12],[66,12],[67,48],[67,72],[67,12],[67,12],[67,48],[67,48],[67,48],[65,16],[65,16],[65,16],[65,16],[65,16],[66,16],[67,72],[71,24],[74,96],[57,48],[53,48],[77,72],[76,12],[75,12],[74,96],[57,96],[59,192],[67,72],[71,24],[74,96],[57,72],[53,24],[72,32],[71,32],[72,32],[74,96],[50,72],[50,12],[54,12],[55,192],[67,72],[71,24],[74,96],[57,24],[53,72],[77,72],[76,12],[75,12],[74,96],[60,24],[57,72],[59,72],[55,24],[53,96],[67,72],[71,24],[74,96],[55,32],[53,40],[57,24],[77,32],[76,32],[77,32],[79,72],[82,24],[79,96],[79,96],[81,96],[82,72],[77,24],[77,96],[62,96],[82,48],[83,48],[84,72],[79,24],[79,96],[64,96],[84,48],[85,48],[86,12],[0,24],[74,12],[0,36],[74,12],[0,36],[74,12],[0,36],[74,12],[0,36],[74,12],[0,36],[74,12],[84,32],[84,32],[85,32],[86,12],[0,24],[74,12],[0,36],[74,12],[0,36],[74,12],[0,36],[74,12],[74,12],[0,24],[74,12],[0,36],[74,12],[84,32],[84,32],[83,32]],
      },
      {
        inst: 'gbaBass',
        gain: 0.105,
        events: [[55,12],[0,12],[50,12],[0,12],[55,12],[0,36],[55,12],[0,60],[55,12],[55,12],[55,12],[0,36],[55,12],[0,36],[55,12],[0,36],[53,16],[53,16],[53,16],[53,16],[53,16],[57,16],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[53,48],[48,24],[53,48],[48,24],[53,24],[48,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[53,48],[48,24],[53,48],[48,24],[53,24],[48,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[53,48],[48,24],[53,48],[48,24],[53,24],[48,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[53,48],[48,24],[53,48],[48,24],[53,24],[48,24],[55,48],[50,24],[55,48],[50,24],[55,24],[50,24],[55,48],[50,24],[57,48],[53,24],[57,24],[53,24],[58,48],[53,24],[58,48],[53,24],[58,24],[53,24],[58,48],[53,24],[58,48],[53,24],[59,24],[55,24],[60,48],[55,24],[60,48],[55,24],[60,24],[55,24],[60,48],[55,24],[60,48],[55,24],[61,24],[57,24],[62,12],[0,60],[74,48],[0,48],[86,48],[74,48],[0,24],[60,32],[60,32],[61,32],[62,12],[0,60],[86,48],[0,48],[74,48],[0,72],[60,32],[60,32],[59,32]],
      },
    ],
    drums: [[0,24],['M',6],['M',6],['L',6],['L',6],['S',12],[0,36],['S',12],[0,60],['S',12],['S',12],['S',12],[0,36],['S',12],['S',12],['S',12],[0,36],['M',16],['L',16],['S',16],['M',16],['S',16],['K',16],['S',12],[0,36],['S',12],[0,60],['S',12],['S',12],['M',12],[0,36],['S',12],[0,36],['S',12],[0,60],['S',12],['M',12],['S',12],[0,36],['S',12],[0,36],['S',12],[0,60],['S',12],['M',12],['S',12],[0,36],['S',12],[0,36],['S',12],[0,60],['S',12],['S',12],['M',12],[0,12],['M',12],['S',12],['S',12],[0,36],['S',12],[0,60],['M',12],['S',12],['S',12],[0,36],['S',12],[0,36],['S',12],[0,60],['S',12],['M',12],['S',12],[0,12],['S',12],[0,12],['S',12],[0,36],['S',12],[0,60],['M',12],['S',12],['S',12],[0,36],['S',12],[0,36],['S',12],[0,60],['S',12],['M',12],['S',12],[0,12],['M',6],['M',6],['L',6],['L',6],['S',12],[0,36],['S',12],[0,60],['S',12],['M',12],['S',12],[0,36],['S',12],[0,36],['S',12],[0,60],['M',12],['S',12],['S',12],[0,36],['S',12],[0,36],['S',12],[0,60],['S',12],['M',12],['S',12],[0,36],['S',12],[0,36],['S',12],[0,60],['M',12],['S',12],['S',12],[0,12],['M',12],['S',12],['S',12],[0,36],['S',12],[0,60],['S',12],['M',12],['S',12],[0,36],['S',12],[0,36],['S',12],[0,60],['M',12],['S',12],['S',12],[0,36],['S',12],[0,36],['S',12],[0,60],['M',12],['S',12],['S',12],[0,12],['L',12],['M',12],['S',12],[0,36],['M',12],[0,60],['S',12],['L',12],['S',12],[0,12],['M',6],['M',6],['L',6],['L',6],['K',12],[0,36],['S',12],[0,60],['M',12],['S',12],['K',12],[0,36],['S',12],[0,36],['M',12],[0,60],['M',12],['S',12],['M',12],[0,36],['S',12],[0,36],['M',12],[0,60],['S',12],['M',12],['L',12],[0,12],['M',12],['S',12],['S',12],[0,36],['M',12],[0,60],['S',12],['M',12],['S',12],[0,36],['O',12],[0,60],['S',12],['0',36],['M',12],['S',12],['K',12],[0,60],['S',12],['M',12],['S',12],[0,12],['K',12],[0,12],['S',32],['M',32],['K',32],['O',12],[0,60],['S',12],['0',36],['M',12],['S',12],['M',12],[0,60],['S',12],['M',12],['K',12],[0,12],['M',12],['S',12],['S',32],['M',32],['S',32]],
  }),

  // 2-45. Verbatim pret/pokered tracks are compiled lazily from POKERED_MUSIC_DATA (see getCompiledTrack)

  // 28. Evolution Suspense Theme (64 steps, loopStart: 0) — Rising GBA chiptune pulse arpeggios
  evo: {
    stepSec: 0.125,
    loopStart: 0,
    drumGain: 0.72,
    channels: [
      {
        inst: 'pulse25',
        gain: 0.082,
        gate: 0.8,
        notes: [
          60, 64, 67, 72, 60, 64, 67, 72, 62, 66, 69, 74, 62, 66, 69, 74,
          64, 68, 71, 76, 64, 68, 71, 76, 65, 69, 72, 77, 65, 69, 72, 77,
          67, 71, 74, 79, 67, 71, 74, 79, 69, 73, 76, 81, 69, 73, 76, 81,
          71, 75, 78, 83, 72, 76, 79, 84, 74, 78, 81, 86, 76, 79, 83, 88,
        ],
      },
      {
        inst: 'pulse12',
        gain: 0.048,
        gate: 0.72,
        notes: [
          72, 67, 64, 60, 72, 67, 64, 60, 74, 69, 66, 62, 74, 69, 66, 62,
          76, 71, 68, 64, 76, 71, 68, 64, 77, 72, 69, 65, 77, 72, 69, 65,
          79, 74, 71, 67, 79, 74, 71, 67, 81, 76, 73, 69, 81, 76, 73, 69,
          83, 78, 75, 71, 84, 79, 76, 72, 86, 81, 78, 74, 88, 83, 79, 76,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.1,
        notes: [
          48, 0, 48, 0, 48, 0, 48, 0, 50, 0, 50, 0, 50, 0, 50, 0,
          52, 0, 52, 0, 52, 0, 52, 0, 53, 0, 53, 0, 53, 0, 53, 0,
          55, 0, 55, 0, 55, 0, 55, 0, 57, 0, 57, 0, 57, 0, 57, 0,
          59, 0, 59, 0, 60, 0, 60, 0, 62, 0, 62, 0, 64, 0, 64, 0,
        ],
      },
    ],
    drums: [
      'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0,
      'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0,
      'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0,
      'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'K', 'S', 'S', 'S', 'S', 'S',
    ],
  },
};

// Backward-compatible & zone/encounter aliases (alias -> canonical track key)
const TRACK_ALIASES = {
  town: 'pallet',
  overworld: 'route1',
  route: 'route1',
  route11: 'route24',
  routes1: 'route1',
  routes2: 'route2',
  routes3: 'route3',
  routes4: 'route24',
  wild: 'battle',
  trainer: 'trainerBattle',
  trainerbattle: 'trainerBattle',
  gymbattle: 'gymBattle',
  final: 'champion',
  league: 'indigo',
  static: 'battle',
  legendary: 'gymBattle',
  rocketHideout: 'cave',
  meetrival: 'meetRival',
  meeteviltrainer: 'meetEvilTrainer',
  meetmaletrainer: 'meetMaleTrainer',
  meetfemaletrainer: 'meetFemaleTrainer',
  victorytrainer: 'trainerVictory',
  victorygym: 'gymVictory',
  ssanne: 'ssAnne',
  silphco: 'silphCo',
  pokemontower: 'pokemonTower',
  mansion: 'cinnabarMansion',
  cycling: 'bikeRiding',
  meetoak: 'meetProfOak',
  halloffame: 'hallOfFame',
  dungeon1: 'cave',
  dungeon2: 'forest',
  museumguy: 'museumGuy',
  unusedsong: 'unusedSong',
};

// Lazily-compiled Verbatim pret/pokered tracks (keys of POKERED_MUSIC_DATA; the data module is
// dynamically imported by ensureMusicDataLoaded() so it stays out of the boot module graph).
const POKERED_TRACK_KEYS = new Set([
  'pallet', 'route1', 'route3', 'city', 'cerulean', 'vermilion', 'celadon', 'lavender', 'cinnabar',
  'lab', 'center', 'gym', 'gamecorner', 'cave', 'forest', 'indigo', 'battle', 'trainerBattle',
  'gymBattle', 'champion', 'victory', 'trainerVictory', 'gymVictory', 'hallOfFame', 'meetRival',
  'pkmnHealed', 'route2', 'route24', 'pokemonTower', 'silphCo', 'safariZone', 'cinnabarMansion',
  'surfing', 'bikeRiding', 'meetMaleTrainer', 'meetFemaleTrainer', 'meetEvilTrainer', 'meetProfOak',
  'ssAnne', 'credits', 'dungeon3', 'jigglypuff', 'museumGuy', 'unusedSong',
]);

let POKERED_MUSIC_DATA = null;
let _cryData = null;
let _baseCries = null;
let _musicDataPromise = null;
// Retry backoff for a failed lazy import, so every SFX unlock() doesn't re-request a broken chunk.
let _musicDataFailCount = 0;
let _musicDataRetryAt = 0;
let _musicDataLastError = null;

function ensureMusicDataLoaded() {
  if (POKERED_MUSIC_DATA && _cryData && _baseCries) return Promise.resolve(POKERED_MUSIC_DATA);
  if (!_musicDataPromise && _musicDataFailCount > 0 && Date.now() < _musicDataRetryAt) {
    return Promise.reject(_musicDataLastError || new Error('Music data unavailable'));
  }
  if (!_musicDataPromise) {
    _musicDataPromise = Promise.all([
      import('../data/pokeredMusicData.js'),
      import('../data/pokeredCryData.js'),
    ])
      .then(([musicMod, cryMod]) => {
        POKERED_MUSIC_DATA = musicMod.POKERED_MUSIC_DATA;
        _cryData = cryMod.POKERED_CRY_DATA;
        _baseCries = cryMod.POKERED_BASE_CRIES;
        _musicDataFailCount = 0;
        _musicDataRetryAt = 0;
        _musicDataLastError = null;
        return POKERED_MUSIC_DATA;
      })
      .catch((err) => {
        _musicDataPromise = null;
        _musicDataFailCount += 1;
        _musicDataLastError = err;
        _musicDataRetryAt = Date.now() + Math.min(60000, 2000 * 2 ** (_musicDataFailCount - 1));
        throw err;
      });
  }
  return _musicDataPromise;
}

function isMusicDataLoaded() {
  return Boolean(POKERED_MUSIC_DATA && _cryData && _baseCries);
}

/** Canonical track key (resolves aliases such as 'town' -> 'pallet'). */
function canonicalTrackKey(key) {
  return Object.prototype.hasOwnProperty.call(TRACK_ALIASES, key) ? TRACK_ALIASES[key] : key;
}

/** True if the track key is known (inline, lazy Pokered, or alias), regardless of load state. */
function hasTrack(key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(TRACKS, key);
}

/** True when the track is a Pokered track whose data module has not finished loading yet. */
function trackNeedsMusicData(key) {
  return !POKERED_MUSIC_DATA && POKERED_TRACK_KEYS.has(canonicalTrackKey(key));
}

/** Compile a Pokered track on first request and cache it into TRACKS. */
function getCompiledTrack(key) {
  const k = canonicalTrackKey(key);
  const desc = Object.getOwnPropertyDescriptor(TRACKS, k);
  if (desc && 'value' in desc) return desc.value;
  if (!POKERED_MUSIC_DATA || !POKERED_TRACK_KEYS.has(k) || !POKERED_MUSIC_DATA[k]) return undefined;
  const compiled = compilePokeredTrack(POKERED_MUSIC_DATA[k]);
  Object.defineProperty(TRACKS, k, { value: compiled, writable: true, enumerable: true, configurable: true });
  return compiled;
}

for (const key of [...POKERED_TRACK_KEYS, ...Object.keys(TRACK_ALIASES)]) {
  Object.defineProperty(TRACKS, key, {
    enumerable: true,
    configurable: true,
    get: () => getCompiledTrack(key),
  });
}

// Keyed by canonical track key so they never force compilation of Pokered tracks.
const FAST_FADE_IN_KEYS = new Set([
  'intro', 'title', 'victory', 'trainerVictory', 'gymVictory', 'meetProfOak', 'meetRival',
  'meetMaleTrainer', 'meetFemaleTrainer', 'meetEvilTrainer', 'jigglypuff', 'pkmnHealed', 'museumGuy',
]);

const BATTLE_KEYS = new Set(['battle', 'trainerBattle', 'gymBattle', 'champion']);

const CRY_PROFILES = {
  pyrojoe: { wave: 'square', accent: 'triangle', steps: [[440, 0.09, 680], [660, 0.12, 520]] },
  blazojoe: { wave: 'sawtooth', accent: 'square', steps: [[260, 0.13, 460], [440, 0.19, 210]] },
  bulbajoe: { wave: 'triangle', accent: 'sine', steps: [[350, 0.08, 440], [430, 0.13, 380]] },
  florajoe: { wave: 'triangle', accent: 'sine', steps: [[410, 0.09, 620], [560, 0.14, 490], [660, 0.12, 540]] },
  aquajoe: { wave: 'sine', accent: 'triangle', steps: [[380, 0.08, 580], [520, 0.13, 420]] },
  hydrojoe: { wave: 'sawtooth', accent: 'sine', steps: [[210, 0.12, 340], [320, 0.2, 175]] },
  voltajoe: { wave: 'square', accent: 'triangle', steps: [[720, 0.06, 1140], [980, 0.09, 840]] },
  thundajoe: { wave: 'square', accent: 'sawtooth', steps: [[560, 0.06, 1260], [880, 0.06, 1380], [1080, 0.12, 740]] },
  bouldajoe: { wave: 'sawtooth', accent: 'triangle', steps: [[155, 0.12, 115], [130, 0.16, 105]] },
  titanojoe: { wave: 'sawtooth', accent: 'square', steps: [[112, 0.14, 78], [96, 0.22, 68]] },
  aerojoe: { wave: 'triangle', accent: 'sine', steps: [[580, 0.08, 920], [860, 0.13, 620]] },
  galejoe: { wave: 'square', accent: 'triangle', steps: [[490, 0.09, 980], [840, 0.16, 680]] },
  spectrajoe: { wave: 'triangle', accent: 'pulse25', steps: [[640, 0.08, 390], [560, 0.09, 310], [680, 0.13, 270]] },
  nidojoe: { wave: 'sawtooth', accent: 'square', steps: [[310, 0.08, 490], [420, 0.11, 240], [360, 0.14, 190]] },
  frostajoe: { wave: 'sine', accent: 'triangle', steps: [[760, 0.07, 1020], [960, 0.12, 860]] },
  psyjoe: { wave: 'sine', accent: 'triangle', steps: [[520, 0.09, 860], [660, 0.14, 990]] },
  magmajoe: { wave: 'sawtooth', accent: 'square', steps: [[180, 0.11, 270], [240, 0.18, 135]] },
  dracojoe: { wave: 'sawtooth', accent: 'square', steps: [[260, 0.1, 520], [480, 0.18, 360]] },
  omnijoe: { wave: 'triangle', accent: 'sine', steps: [[440, 0.1, 880], [660, 0.12, 1320], [880, 0.22, 1046]] },
  // Canonical Pokémon Red Title Screen species cries
  weedlejoe: { wave: 'square', accent: 'pulse25', steps: [[780, 0.06, 980], [920, 0.08, 660]] },
  nidoranjoe: { wave: 'sawtooth', accent: 'square', steps: [[340, 0.07, 520], [450, 0.11, 270]] },
  scytherjoe: { wave: 'square', accent: 'sawtooth', steps: [[640, 0.05, 1180], [980, 0.07, 480], [720, 0.1, 340]] },
  clefairyjoe: { wave: 'sine', accent: 'triangle', steps: [[560, 0.08, 790], [740, 0.09, 980], [880, 0.12, 720]] },
  rhydonjoe: { wave: 'sawtooth', accent: 'square', steps: [[125, 0.14, 88], [105, 0.2, 72]] },
  abrajoe: { wave: 'triangle', accent: 'sine', steps: [[620, 0.08, 960], [840, 0.12, 1120]] },
  gastlyjoe: { wave: 'triangle', accent: 'pulse25', steps: [[540, 0.08, 360], [480, 0.11, 290]] },
  dittojoe: { wave: 'sine', accent: 'triangle', steps: [[420, 0.07, 680], [640, 0.09, 440]] },
  pidgeottojoe: { wave: 'square', accent: 'triangle', steps: [[660, 0.07, 1060], [920, 0.11, 690]] },
  onixjoe: { wave: 'sawtooth', accent: 'triangle', steps: [[138, 0.13, 96], [116, 0.19, 82]] },
  ponytajoe: { wave: 'square', accent: 'triangle', steps: [[520, 0.07, 880], [780, 0.1, 620], [860, 0.12, 540]] },
  magikarpjoe: { wave: 'triangle', accent: 'sine', steps: [[310, 0.08, 490], [440, 0.1, 320]] },
};

function hashSpeciesId(id) {
  let h = 2166136261;
  const s = String(id || 'joe');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicMuted = false;
    this.musicVolume = 0.7;
    this.sfxVolume = 0.85;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicBus = null;
    this.musicFilter = null;
    this.musicCompressor = null;

    this._waves = null;
    this._noiseBuffer = null;

    this.currentTrack = 'none';
    this._playingTrack = 'none';
    this._activeTrackBus = null;
    this._fadingBuses = new Set();
    this._fadeTimerId = null;
    this._jingleTimerId = null;
    this._jingleResumeTrack = null;
    this._transitionToken = 0;
    this._musicRequestToken = 0;
    this._pendingMusicRequest = null;
    this._cryRequestToken = 0;
    this._fadeOutEndTime = 0;
    this._stepIndex = 0;
    this._nextNoteTime = 0;
    this._schedulerId = null;

    this._lowHpAlarmId = null;
    this._lowHpAlarmActive = false;
    this._expFillTimerId = null;
    this._lastBumpTime = -Infinity;

    this._tabHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
    this._bindVisibilityHandlers();
  }

  _isHidden() {
    return Boolean(this._tabHidden || (typeof document !== 'undefined' && document.hidden));
  }

  _bindVisibilityHandlers() {
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this._onTabHidden();
        } else {
          this._onTabVisible();
        }
      });
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', () => this._onTabHidden());
      window.addEventListener('pageshow', () => {
        if (typeof document === 'undefined' || !document.hidden) {
          this._onTabVisible();
        }
      });
    }
  }

  _onTabHidden() {
    this._tabHidden = true;
    this._stopScheduler();
    this._stopLowHpTimer();
    this._stopExpFill();
    if (this._fadeTimerId !== null || this._jingleTimerId !== null) {
      this._clearFadeTimer();
      this._clearJingleTimer();
      this._jingleResumeTrack = null;
      this._transitionToken += 1;
      this._fadeOutEndTime = 0;
      if (this._activeTrackBus) {
        this._retireTrackBus(this._activeTrackBus, 0.04);
        this._activeTrackBus = null;
      }
      this._playingTrack = 'none';
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  _onTabVisible() {
    this._tabHidden = false;
    if (!this.ctx) return;

    const resumePlayback = () => {
      if (this._isHidden() || !this.ctx) return;
      if (this.currentTrack !== 'none' && !this.musicMuted && !this._schedulerId && !this._fadeTimerId) {
        if (this.isSameTrack(this.currentTrack, this._playingTrack) && this._activeTrackBus) {
          this._rampGain(this._activeTrackBus.gain, 1, 0.2);
          this._startScheduler();
        } else {
          this._startTrackNow(this.currentTrack, 0.25);
        }
      }
      if (this._lowHpAlarmActive && !this.muted && this._lowHpAlarmId === null) {
        this._startLowHpTimer();
      }
    };

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(resumePlayback).catch(() => {});
    } else {
      resumePlayback();
    }
  }

  _initWaves() {
    if (!this.ctx || this._waves) return;
    const duties = {
      pulse12: 0.125,
      pulse25: 0.25,
      pulse50: 0.5,
    };
    this._waves = {};
    for (const [name, duty] of Object.entries(duties)) {
      const { real, imag } = buildPulseWaveData(duty);
      this._waves[name] = this.ctx.createPeriodicWave(real, imag);
    }
  }

  _initNoiseBuffer() {
    if (!this.ctx || this._noiseBuffer) return;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._noiseBuffer = buffer;
  }

  unlock({ skipAutoStart = false } = {}) {
    if (typeof window === 'undefined') return;
    this.preloadMusicData();
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;
        this.sfxGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicMuted ? 0 : this.musicVolume * 0.65;
        this.musicGain.connect(this.ctx.destination);

        // GBA speaker warm lowpass roll-off -> gentle glue compressor -> musicGain
        this.musicFilter = this.ctx.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.frequency.value = 9200;
        this.musicFilter.Q.value = 0.7;

        this.musicCompressor = this.ctx.createDynamicsCompressor();
        this.musicCompressor.threshold.value = -16;
        this.musicCompressor.knee.value = 12;
        this.musicCompressor.ratio.value = 4;
        this.musicCompressor.attack.value = 0.005;
        this.musicCompressor.release.value = 0.12;

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 1.0;
        this.musicBus.connect(this.musicFilter);
        this.musicFilter.connect(this.musicCompressor);
        this.musicCompressor.connect(this.musicGain);

        this._initWaves();
        this._initNoiseBuffer();
      }
    } else {
      this._initWaves();
      this._initNoiseBuffer();
    }
    if (this._isHidden()) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!skipAutoStart && this.currentTrack !== 'none' && !this.musicMuted && !this._schedulerId && !this._fadeTimerId) {
      this._startTrackNow(this.currentTrack, this._getDefaultFadeTimes(this.currentTrack).fadeIn);
    }
    if (this._lowHpAlarmActive && !this.muted && this._lowHpAlarmId === null) {
      this._startLowHpTimer();
    }
  }

  /** Unlock and await AudioContext resume from a user gesture so cold-start sound is immediately active. */
  async ensureResumed() {
    this.unlock();
    if (!this.ctx || this._isHidden()) return false;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore browser resume rejection
      }
    }
    return this.ctx.state === 'running';
  }

  /** Classic crisp 2-note Game Boy power-on chime ("ba-ding!") on cold start. */
  playBootChime() {
    this.unlock();
    this._tone(987.77, 0.07, 'pulse25', 0.11, 0);
    this._tone(1318.51, 0.26, 'pulse25', 0.12, 0.07);
    this._tone(1318.51, 0.24, 'triangle', 0.045, 0.07);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.02);
    }
    if (this.muted) {
      this._stopLowHpTimer();
      this._stopExpFill();
    } else if (this._lowHpAlarmActive && !this._isHidden()) {
      this._startLowHpTimer();
    }
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicMuted ? 0 : this.musicVolume * 0.65,
        this.ctx.currentTime,
        0.04
      );
    }
    if (this.musicMuted) {
      this._clearFadeTimer();
      this._clearJingleTimer();
      this._jingleResumeTrack = null;
      this._transitionToken += 1;
      this._fadeOutEndTime = 0;
      this._stopScheduler();
      if (this._activeTrackBus) {
        this._retireTrackBus(this._activeTrackBus, 0.04);
        this._activeTrackBus = null;
      }
      this._playingTrack = 'none';
    } else if (this.currentTrack !== 'none' && !this._isHidden() && !this._schedulerId && !this._fadeTimerId) {
      this._startTrackNow(this.currentTrack, 0.25);
    }
  }

  setMusicVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    this.musicVolume = Math.max(0, Math.min(1, n));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicMuted ? 0 : this.musicVolume * 0.65,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  setSfxVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    this.sfxVolume = Math.max(0, Math.min(1, n));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        this.muted ? 0 : this.sfxVolume,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  _resolveTrackKey(trackName) {
    return hasTrack(trackName) ? trackName : 'none';
  }

  hasTrack(trackName) {
    return hasTrack(trackName);
  }

  getTrackNames() {
    return Object.keys(TRACKS);
  }

  /** Cached async load of the lazily-imported Pokered music data module. */
  ensureMusicDataLoaded() {
    return ensureMusicDataLoaded();
  }

  /** Fire-and-forget warm-up of the Pokered music data (never throws, never blocks). */
  preloadMusicData() {
    if (isMusicDataLoaded()) return;
    ensureMusicDataLoaded().catch(() => {});
  }

  isSameTrack(trackA, trackB = this.currentTrack) {
    const a = this._resolveTrackKey(trackA);
    const b = this._resolveTrackKey(trackB);
    if (a === 'none' && b === 'none') return true;
    return a !== 'none' && b !== 'none' && canonicalTrackKey(a) === canonicalTrackKey(b);
  }

  _getDefaultFadeTimes(nextKey) {
    if (nextKey === 'none') return { fadeOut: 0.38, fadeIn: 0 };
    const canonical = canonicalTrackKey(nextKey);
    if (FAST_FADE_IN_KEYS.has(canonical)) return { fadeOut: 0.2, fadeIn: 0.08 };
    if (BATTLE_KEYS.has(canonical)) return { fadeOut: 0.22, fadeIn: 0.18 };
    return { fadeOut: 0.4, fadeIn: 0.45 };
  }

  _clearFadeTimer() {
    if (this._fadeTimerId !== null) {
      clearTimeout(this._fadeTimerId);
      this._fadeTimerId = null;
    }
  }

  _clearJingleTimer() {
    if (this._jingleTimerId !== null) {
      clearTimeout(this._jingleTimerId);
      this._jingleTimerId = null;
    }
  }

  playJingle(trackName, { resumeTrack = null, fadeOut = 0.12, fadeIn = 0.03, resumeFadeIn = 0.45 } = {}) {
    const key = this._resolveTrackKey(trackName);
    if (key === 'none') return false;
    if (this.musicMuted || this._isHidden()) return false;

    if (trackNeedsMusicData(key)) {
      // Music data still loading: replay once ready unless a newer music request superseded this one.
      const reqToken = ++this._musicRequestToken;
      this.ensureMusicDataLoaded()
        .then(() => {
          if (reqToken !== this._musicRequestToken) return;
          this.playJingle(trackName, { resumeTrack, fadeOut, fadeIn, resumeFadeIn });
        })
        .catch(() => {});
      return true;
    }

    const targetResume = resumeTrack
      ? this._resolveTrackKey(resumeTrack)
      : (this._jingleResumeTrack || (this.currentTrack !== 'none' && !this.isSameTrack(key, this.currentTrack) ? this.currentTrack : 'none'));

    this._clearJingleTimer();
    this._jingleResumeTrack = targetResume;
    this.playMusic(key, { fadeOut, fadeIn, restart: true, _isJingle: true });
    const token = this._transitionToken;

    const tr = getCompiledTrack(key);
    const totalSteps = tr?.channels?.[0]?.notes?.length || 0;
    const jingleSec = totalSteps > 0 ? totalSteps * tr.stepSec : 2.0;
    const waitMs = Math.round((fadeOut + jingleSec + 0.12) * 1000);

    this._jingleTimerId = setTimeout(() => {
      if (token !== this._transitionToken) return;
      this._jingleTimerId = null;
      const back = this._jingleResumeTrack;
      this._jingleResumeTrack = null;
      if (back && back !== 'none') {
        this.playMusic(back, { fadeOut: 0.08, fadeIn: resumeFadeIn });
      }
    }, waitMs);

    return true;
  }

  _rampGain(gainParam, targetValue, durationSec) {
    if (!gainParam || !this.ctx) return;
    const now = this.ctx.currentTime;
    const target = Math.max(0, Math.min(1, Number(targetValue) || 0));
    const dur = Math.max(0, Number(durationSec) || 0);
    try {
      if (typeof gainParam.cancelAndHoldAtTime === 'function') {
        gainParam.cancelAndHoldAtTime(now);
      } else {
        gainParam.cancelScheduledValues(now);
        gainParam.setValueAtTime(gainParam.value, now);
      }
    } catch {
      try {
        gainParam.cancelScheduledValues(now);
        gainParam.setValueAtTime(gainParam.value, now);
      } catch {}
    }
    if (dur <= 0.004) {
      gainParam.setValueAtTime(target, now);
    } else {
      gainParam.linearRampToValueAtTime(target, now + dur);
    }
  }

  _createTrackBus(initialGain = 1) {
    if (!this.ctx) return null;
    const dest = this.musicBus || this.musicGain;
    if (!dest) return null;
    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(Math.max(0, Math.min(1, initialGain)), this.ctx.currentTime);
    bus.connect(dest);
    return bus;
  }

  _retireTrackBus(bus, fadeSec = 0.04) {
    if (!bus) return;
    const dur = Math.max(0, Number(fadeSec) || 0);
    if (this.ctx) {
      this._rampGain(bus.gain, 0, dur);
    }
    this._fadingBuses.add(bus);
    setTimeout(() => {
      try {
        bus.disconnect();
      } catch {}
      this._fadingBuses.delete(bus);
    }, Math.max(40, Math.round((dur + 0.08) * 1000)));
  }

  _startTrackNow(trackKey, fadeInSec = 0) {
    this._stopScheduler();
    if (this._activeTrackBus) {
      this._retireTrackBus(this._activeTrackBus, 0.04);
      this._activeTrackBus = null;
    }
    this._playingTrack = trackKey;
    this._stepIndex = 0;
    this._nextNoteTime = 0;
    this._fadeOutEndTime = 0;
    if (trackKey === 'none') return;
    this.unlock({ skipAutoStart: true });
    if (!this.ctx || this.musicMuted || this._isHidden()) return;
    const fadeIn = Math.max(0, Number(fadeInSec) || 0);
    this._activeTrackBus = this._createTrackBus(fadeIn > 0.004 ? 0 : 1);
    this._nextNoteTime = this.ctx.currentTime + 0.03;
    this._startScheduler();
    if (fadeIn > 0.004 && this._activeTrackBus) {
      this._rampGain(this._activeTrackBus.gain, 1, fadeIn);
    }
  }

  fadeOutMusic(durationSec = 0.25) {
    if (
      !this.ctx ||
      this.ctx.state !== 'running' ||
      this.musicMuted ||
      this._isHidden() ||
      !this._activeTrackBus ||
      !this._schedulerId
    ) {
      return;
    }
    const dur = Math.max(0.02, Number(durationSec) || 0.25);
    this._clearFadeTimer();
    this._clearJingleTimer();
    this._jingleResumeTrack = null;
    const token = ++this._transitionToken;
    this._rampGain(this._activeTrackBus.gain, 0, dur);
    this._fadeOutEndTime = this.ctx.currentTime + dur;
    this._fadeTimerId = setTimeout(() => {
      if (token !== this._transitionToken) return;
      this._fadeTimerId = null;
      this._fadeOutEndTime = 0;
      this._stopScheduler();
      if (this._activeTrackBus) {
        this._retireTrackBus(this._activeTrackBus, 0.04);
        this._activeTrackBus = null;
      }
      this._playingTrack = 'none';
    }, Math.round(dur * 1000));
  }

  playMusic(trackName = 'none', options = {}) {
    const next = this._resolveTrackKey(trackName);
    const requestToken = ++this._musicRequestToken;
    if (trackNeedsMusicData(next)) {
      // Pokered data not loaded yet: remember the request, load, then play only if still the latest.
      this._pendingMusicRequest = { trackName, options, token: requestToken };
      // Don't let the previous track (or a stale in-flight fade → start) keep playing over the
      // new scene (e.g. overworld music through a battle) while the data loads.
      if (!this.isSameTrack(next, this._playingTrack)) {
        this._clearFadeTimer();
        this._transitionToken += 1;
        const fade = options?.immediate ? 0.02 : (options?.fadeOut ?? this._getDefaultFadeTimes(next).fadeOut);
        this.fadeOutMusic(fade);
      }
      this.ensureMusicDataLoaded()
        .then(() => {
          const pending = this._pendingMusicRequest;
          if (!pending || pending.token !== requestToken || requestToken !== this._musicRequestToken) return;
          this._pendingMusicRequest = null;
          this.playMusic(pending.trackName, pending.options);
        })
        .catch(() => {
          if (this._pendingMusicRequest?.token === requestToken) this._pendingMusicRequest = null;
        });
      return;
    }
    this._pendingMusicRequest = null;
    const { immediate = false, restart = false, _isJingle = false } = options || {};
    const defaults = this._getDefaultFadeTimes(next);
    const fadeOut = immediate ? 0 : (options?.fadeOut ?? defaults.fadeOut);
    const fadeIn = immediate ? 0 : (options?.fadeIn ?? defaults.fadeIn);

    if (!restart && this.isSameTrack(next, this.currentTrack)) {
      if (next === 'none') return;
      if (this.isSameTrack(next, this._playingTrack) && this._activeTrackBus && this._schedulerId) {
        if (this._fadeTimerId !== null || this._fadeOutEndTime > 0) {
          this._clearFadeTimer();
          this._transitionToken += 1;
          this._fadeOutEndTime = 0;
          this._rampGain(this._activeTrackBus.gain, 1, 0.25);
        }
        return;
      }
      if (!this._fadeTimerId && !this._schedulerId && !this.musicMuted && !this._isHidden()) {
        this._startTrackNow(next, fadeIn);
      }
      return;
    }

    if (!_isJingle) {
      this._clearJingleTimer();
      this._jingleResumeTrack = null;
    }
    this.currentTrack = next;
    this._clearFadeTimer();
    const token = ++this._transitionToken;

    if (!restart && next !== 'none' && this.isSameTrack(next, this._playingTrack) && this._activeTrackBus && this._schedulerId) {
      this._fadeOutEndTime = 0;
      this._rampGain(this._activeTrackBus.gain, 1, Math.min(0.3, fadeIn || 0.25));
      return;
    }

    const hasAudibleMusic = Boolean(
      this.ctx &&
      this.ctx.state === 'running' &&
      !this.musicMuted &&
      !this._isHidden() &&
      this._activeTrackBus &&
      (this._schedulerId || this._fadeOutEndTime > this.ctx.currentTime)
    );

    if (!hasAudibleMusic || fadeOut <= 0.004) {
      this._startTrackNow(next, fadeIn);
      return;
    }

    const waitSec =
      this._fadeOutEndTime > this.ctx.currentTime
        ? Math.min(fadeOut, Math.max(0.02, this._fadeOutEndTime - this.ctx.currentTime))
        : fadeOut;
    this._rampGain(this._activeTrackBus.gain, 0, waitSec);
    this._fadeOutEndTime = this.ctx.currentTime + waitSec;
    this._fadeTimerId = setTimeout(() => {
      if (token !== this._transitionToken) return;
      this._fadeTimerId = null;
      this._fadeOutEndTime = 0;
      this._startTrackNow(next, fadeIn);
    }, Math.round(waitSec * 1000));
  }

  stopMusic(options = {}) {
    this.playMusic('none', options);
    this.setLowHpAlarm(false);
    this._stopExpFill();
  }

  _stopLowHpTimer() {
    if (this._lowHpAlarmId !== null) {
      clearInterval(this._lowHpAlarmId);
      this._lowHpAlarmId = null;
    }
  }

  _stopExpFill() {
    if (this._expFillTimerId !== null) {
      clearInterval(this._expFillTimerId);
      this._expFillTimerId = null;
    }
  }

  _startLowHpTimer() {
    if (typeof window === 'undefined' || !this.ctx || this._lowHpAlarmId !== null || this._isHidden() || this.muted) return;
    const pulse = () => {
      if (!this._lowHpAlarmActive || this.muted || this._isHidden() || !this.ctx || this.ctx.state === 'suspended') return;
      this._tone(740, 0.11, 'pulse25', 0.045, 0);
      this._tone(554, 0.13, 'pulse25', 0.042, 0.12);
    };
    pulse();
    this._lowHpAlarmId = setInterval(pulse, 740);
  }

  setLowHpAlarm(active) {
    const next = Boolean(active);
    if (!next) {
      this._lowHpAlarmActive = false;
      this._stopLowHpTimer();
      return;
    }
    if (this._lowHpAlarmActive && this._lowHpAlarmId !== null) return;
    this._lowHpAlarmActive = true;
    this.unlock();
    if (!this._isHidden()) {
      this._startLowHpTimer();
    }
  }

  _stopScheduler() {
    if (this._schedulerId !== null) {
      clearInterval(this._schedulerId);
      this._schedulerId = null;
    }
  }

  _startScheduler() {
    if (typeof window === 'undefined' || !this.ctx || this._schedulerId !== null || this.musicMuted || this._isHidden()) return;
    if (!TRACKS[this._playingTrack]) return;
    this._nextNoteTime = Math.max(this._nextNoteTime, this.ctx.currentTime + 0.04);
    this._schedulerId = setInterval(() => this._tickMusic(), 40);
  }

  _bindVoiceCleanup(sources, sharedNodes) {
    let remaining = sources.length;
    for (let i = 0; i < sources.length; i++) {
      const src = sources[i];
      if (!src) {
        remaining -= 1;
        continue;
      }
      src.onended = () => {
        try {
          src.disconnect();
        } catch {}
        remaining -= 1;
        if (remaining <= 0 && Array.isArray(sharedNodes)) {
          for (let j = 0; j < sharedNodes.length; j++) {
            try {
              sharedNodes[j]?.disconnect();
            } catch {}
          }
        }
      };
    }
  }

  _tickMusic() {
    if (!this.ctx || this.musicMuted || this._isHidden() || !TRACKS[this._playingTrack]) {
      this._stopScheduler();
      return;
    }
    if (this.ctx.state === 'suspended') return;
    const track = TRACKS[this._playingTrack];
    const totalSteps = track.channels[0].notes.length;
    const loopStart = track.loopStart || 0;
    const lookAhead = 0.20;

    if (this._nextNoteTime < this.ctx.currentTime - 0.25) {
      this._nextNoteTime = this.ctx.currentTime + 0.02;
    }

    while (this._nextNoteTime < this.ctx.currentTime + lookAhead) {
      const idx = this._stepIndex % totalSteps;
      const t0 = Math.max(this.ctx.currentTime, this._nextNoteTime);

      for (let c = 0; c < track.channels.length; c++) {
        const ch = track.channels[c];
        const note = ch.notes[idx];
        if (typeof note === 'number' && note > 0) {
          let sustainSteps = 0;
          for (let k = idx + 1; k < ch.notes.length; k++) {
            const nxt = ch.notes[k];
            if (nxt === '-' || (typeof nxt === 'number' && nxt < 0)) {
              sustainSteps++;
            } else {
              break;
            }
          }
          const gate = ch.gate ?? 0.86;
          const dur = track.stepSec * (sustainSteps > 0 ? 1 + sustainSteps - 0.08 : gate);
          this._scheduleVoice(ch.inst, midiToFreq(note), t0, dur, ch.gain);
        }
      }

      if (track.drums) {
        const drum = track.drums[idx];
        if (drum && drum !== '-' && drum !== 0) {
          this._scheduleDrum(drum, t0, track.drumGain ?? 1.0);
        }
      }

      this._nextNoteTime += track.stepSec;
      this._stepIndex += 1;
      if (this._stepIndex >= totalSteps) {
        if (track.noLoop) {
          this._stopScheduler();
          this._playingTrack = 'none';
          break;
        }
        this._stepIndex = loopStart;
      }
    }
  }

  playHeal() {
    this.unlock();
    // Authentic pret/pokered pkmnhealed.asm 5-note Pokémon Center restore jingle
    const healed = getCompiledTrack('pkmnHealed');
    if (!healed) {
      if (trackNeedsMusicData('pkmnHealed')) {
        const requestedAt = Date.now();
        this.ensureMusicDataLoaded()
          .then(() => {
            // Drop the jingle if the data arrived too late to still match the heal moment.
            if (Date.now() - requestedAt <= 1500) this.playHeal();
          })
          .catch(() => this._playFallbackHealJingle());
      } else {
        this._playFallbackHealJingle();
      }
      return;
    }
    const stepSec = healed.stepSec;
    healed.channels.forEach((ch, chIdx) => {
      const notes = ch.notes;
      for (let i = 0; i < notes.length; i++) {
        const note = notes[i];
        if (typeof note !== 'number' || note <= 0) continue;
        let sustainSteps = 0;
        for (let k = i + 1; k < notes.length && notes[k] === '-'; k++) {
          sustainSteps++;
        }
        const dur = Math.max(0.06, stepSec * (1 + sustainSteps - 0.08));
        const delay = i * stepSec;
        const freq = midiToFreq(note);
        if (ch.inst === 'bell') {
          this._bellTone(freq, dur, 0.125, delay);
        } else {
          const wave = chIdx === 2 ? 'triangle' : 'pulse50';
          const gain = chIdx === 2 ? 0.075 : 0.065;
          this._tone(freq, dur, wave, gain, delay);
        }
      }
    });
  }

  _synthesizePokeredCry(speciesId, { fainted = false } = {}) {
    if (this.muted || this._isHidden() || !this.ctx) return false;
    if (!_cryData || !_baseCries) return false;
    const key = String(speciesId || '').toLowerCase();
    const cry = _cryData[key];
    if (!cry) return false;
    const base = _baseCries[cry.baseCry];
    if (!base) return false;

    const DUTY_WAVES = ['pulse12', 'pulse25', 'pulse50', 'pulse25'];
    const tempoScale = ((0x80 + cry.length) / 256) * (fainted ? 1.38 : 1.0);
    const pitchMult = fainted ? 0.78 : 1.0;
    const dest = this.sfxGain || this.ctx.destination;
    const baseTime = this.ctx.currentTime + 0.005;

    const schedulePulseChannel = (chData, gainScale) => {
      if (!chData || !chData.notes?.length) return;
      const dutyPattern = chData.duty || [2, 2, 2, 2];
      let t = baseTime;
      for (let i = 0; i < chData.notes.length; i++) {
        const [len, vol, env, rawFreq] = chData.notes[i];
        const dur = Math.max(0.015, ((len + 1) / GB_FPS) * tempoScale);
        if (vol > 0) {
          const gbFreq = Math.min(2036, (rawFreq + cry.pitch) & 0x7ff);
          const startHz = Math.max(40, Math.min(6000, (131072 / (2048 - gbFreq)) * pitchMult));
          const nextNote = chData.notes[i + 1];
          let endHz = startHz;
          if (fainted) {
            endHz = Math.max(35, startHz * 0.84);
          } else if (nextNote && nextNote[1] > 0) {
            const nextGb = Math.min(2036, (nextNote[3] + cry.pitch) & 0x7ff);
            const nextHz = Math.max(40, Math.min(6000, (131072 / (2048 - nextGb)) * pitchMult));
            endHz = startHz + (nextHz - startHz) * 0.45;
          }

          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          const wave = DUTY_WAVES[dutyPattern[i % dutyPattern.length] & 3] || 'pulse25';
          this._applyWave(osc, wave);
          osc.frequency.setValueAtTime(startHz, t);
          if (Math.abs(endHz - startHz) > 1) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(30, endHz), t + dur);
          }

          const peak = Math.max(0.001, (vol / 15) * gainScale * (fainted ? 0.84 : 1.0));
          const envUp = (env & 8) !== 0;
          const envStep = env & 7;
          gain.gain.setValueAtTime(0.0001, t);
          if (envUp && envStep > 0) {
            gain.gain.linearRampToValueAtTime(peak * 0.35, t + 0.004);
            gain.gain.linearRampToValueAtTime(peak, t + dur * 0.82);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          } else {
            gain.gain.linearRampToValueAtTime(peak, t + 0.004);
            const tail = envStep === 0 ? peak * 0.85 : Math.max(0.0003, peak * 0.18);
            gain.gain.exponentialRampToValueAtTime(tail, t + dur * 0.88);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          }

          osc.connect(gain);
          gain.connect(dest);
          this._bindVoiceCleanup([osc], [gain]);
          osc.start(t);
          osc.stop(t + dur + 0.015);
        }
        t += dur;
      }
    };

    schedulePulseChannel(base.ch5, 0.105);
    schedulePulseChannel(base.ch6, 0.075);

    if (this._noiseBuffer && base.ch8?.length) {
      let t = baseTime;
      for (let i = 0; i < base.ch8.length; i++) {
        const [len, vol, env, poly] = base.ch8[i];
        const dur = Math.max(0.015, ((len + 1) / GB_FPS) * tempoScale);
        if (vol > 0) {
          const shift = (poly >> 4) & 0x0f;
          const div = poly & 0x07;
          const rawNoiseHz = 524288 / (div === 0 ? 0.5 : div) / Math.pow(2, shift + 1);
          const centerHz = Math.max(180, Math.min(5600, rawNoiseHz * (fainted ? 0.72 : 1.0)));

          const src = this.ctx.createBufferSource();
          src.buffer = this._noiseBuffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(centerHz, t);
          filter.Q.setValueAtTime((poly & 8) ? 2.2 : 0.9, t);

          const gain = this.ctx.createGain();
          const peak = Math.max(0.001, (vol / 15) * 0.068 * (fainted ? 0.7 : 1.0));
          const envUp = (env & 8) !== 0 && (env & 7) > 0;
          gain.gain.setValueAtTime(0.0001, t);
          if (envUp) {
            gain.gain.linearRampToValueAtTime(peak * 0.35, t + 0.004);
            gain.gain.linearRampToValueAtTime(peak, t + dur * 0.8);
          } else {
            gain.gain.linearRampToValueAtTime(peak, t + 0.004);
          }
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

          src.connect(filter);
          filter.connect(gain);
          gain.connect(dest);
          this._bindVoiceCleanup([src], [filter, gain]);
          src.start(t, Math.random() * 0.35, dur + 0.01);
          src.stop(t + dur + 0.015);
        }
        t += dur;
      }
    }
    return true;
  }

  /**
   * Play authentic Game Boy pulse + noise + pitch-sweep cry from POKERED_CRY_DATA.
   * Safe no-op if audioCtx is not unlocked yet.
   */
  playCry(speciesId, { fainted = false } = {}) {
    if (this.muted || this._isHidden() || !this.ctx || this.ctx.state === 'suspended') {
      return;
    }
    if (!_cryData || !_baseCries) {
      this._deferCryUntilData(
        speciesId,
        { fainted },
        () => !(this.muted || this._isHidden() || !this.ctx || this.ctx.state === 'suspended')
      );
      return;
    }
    this._initWaves();
    this._initNoiseBuffer();
    if (!this._synthesizePokeredCry(speciesId, { fainted })) {
      this._playFallbackCryProfile(speciesId, { fainted });
    }
  }

  _playFallbackCryProfile(speciesId, { fainted = false } = {}) {
    if (this.muted || this._isHidden() || !this.ctx) return;
    const key = String(speciesId || '').toLowerCase();
    let profile = CRY_PROFILES[key];

    if (!profile) {
      const h = hashSpeciesId(key);
      const waves = ['square', 'triangle', 'sawtooth', 'sine'];
      const base = 180 + (h % 480);
      const mid = base * (0.75 + ((h >> 8) % 80) / 100);
      const end = base * (0.65 + ((h >> 16) % 95) / 100);
      profile = {
        wave: waves[h % waves.length],
        accent: waves[(h >> 2) % waves.length],
        steps: [
          [base, 0.09, mid],
          [mid * 1.08, 0.14, end],
        ],
      };
    }

    const freqMult = fainted ? 0.78 : 1.0;
    const durMult = fainted ? 1.35 : 1.0;
    let offset = 0;
    profile.steps.forEach(([startFreq, dur, slideFreq], i) => {
      const wave = i % 2 === 0 ? profile.wave : profile.accent;
      const d = dur * durMult;
      this._tone(startFreq * freqMult, d, wave, 0.11, offset, (slideFreq || startFreq) * freqMult);
      if (key === 'omnijoe') {
        this._tone(startFreq * 1.5 * freqMult, d, 'sine', 0.06, offset, (slideFreq || startFreq) * 1.5 * freqMult);
      }
      offset += d * 0.78;
    });
  }

  playCreatureCry(speciesId, opts = {}) {
    this.unlock();
    if (this.muted || this._isHidden() || !this.ctx) return;
    if (!_cryData || !_baseCries) {
      this._deferCryUntilData(speciesId, opts, () => !(this.muted || this._isHidden() || !this.ctx));
      return;
    }
    if (!this._synthesizePokeredCry(speciesId, opts)) {
      this._playFallbackCryProfile(speciesId, opts);
    }
  }

  /**
   * Cry requested before the lazy cry data is loaded: only the most recent request plays, and only
   * if the data arrives within ~1s (stale cries such as a faint cry are dropped instead of stacking).
   * If the data fails to load, the procedural CRY_PROFILES fallback plays instead of silence.
   */
  _deferCryUntilData(speciesId, opts, canPlay) {
    const token = ++this._cryRequestToken;
    const requestedAt = Date.now();
    const stillWanted = () =>
      token === this._cryRequestToken && Date.now() - requestedAt <= 1000 && canPlay();
    this.ensureMusicDataLoaded()
      .then(() => {
        if (!stillWanted()) return;
        this._initWaves();
        this._initNoiseBuffer();
        if (!this._synthesizePokeredCry(speciesId, opts)) {
          this._playFallbackCryProfile(speciesId, opts);
        }
      })
      .catch(() => {
        if (!stillWanted()) return;
        this._playFallbackCryProfile(speciesId, opts);
      });
  }

  /** Simple synthesized 5-note restore jingle used when the pokered music data can't be loaded. */
  _playFallbackHealJingle() {
    if (this.muted || this._isHidden() || !this.ctx) return;
    this._initWaves();
    const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
    const durs = [0.14, 0.14, 0.14, 0.14, 0.42];
    let offset = 0;
    for (let i = 0; i < notes.length; i++) {
      this._tone(notes[i], durs[i], 'pulse50', 0.09, offset);
      offset += durs[i] + 0.02;
    }
  }
}

installMethods(SoundEngine, [SoundEngineSynthMethods, SoundEngineSfxMethods]);

export { SoundEngine, TRACKS, CRY_PROFILES, ensureMusicDataLoaded, getCompiledTrack };
export const audio = new SoundEngine();
