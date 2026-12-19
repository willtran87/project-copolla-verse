// Bespoke elemental move VFX entry point: key list + dispatch table.
// Per-element handlers live in ./vfxElemental/.

import {
  playEmber,
  playFlamethrower,
  playFirespin,
  playFireblast,
  playWatergun,
  playHydropump,
  playBubble,
  playBubblebeam,
  playSurf,
  playWaterfall,
} from './vfxElemental/fireWater.js';
import {
  playThundershock,
  playThunderbolt,
  playThunder,
  playThunderwave,
  playVoltsurge,
  playIcebeam,
  playBlizzard,
  playAurorabeam,
  playMist,
  playHaze,
} from './vfxElemental/electricIce.js';
import {
  playVinewhip,
  playLotuswhip,
  playRazorleaf,
  playPetaldance,
  playSolarbeam,
  playAbsorb,
  playMegadrain,
  playGigadrain,
  playLeechlife,
  playLeechseed,
  playSleeppowder,
  playPoisonpowder,
  playStunspore,
  playSpore,
  playGrowth,
} from './vfxElemental/grass.js';
import {
  playAcid,
  playSludge,
  playSludgebomb,
  playSmog,
  playPoisongas,
  playToxic,
  playSmokescreen,
  playAcidarmor,
} from './vfxElemental/poison.js';
import {
  playConfusion,
  playPsybeam,
  playPsychic,
  playPsywave,
  playHypnosis,
  playNightshade,
  playDreameater,
  playConfuseray,
  playShadowball,
  playMeditate,
  playAmnesia,
  playBarrier,
  playReflect,
  playLightscreen,
  playTeleport,
} from './vfxElemental/psychicGhost.js';
import {
  playHyperbeam,
  playSonicboom,
  playTriattack,
  playDragonrage,
  playDragonbreath,
  playDracopulse,
  playOutrage,
  playTwister,
} from './vfxElemental/dragonBeams.js';

const ELEMENTAL_LIST = [
  // 1. Fire (4)
  'ember',
  'flamethrower',
  'firespin',
  'fireblast',
  // 2. Water (6)
  'watergun',
  'hydropump',
  'bubble',
  'bubblebeam',
  'surf',
  'waterfall',
  // 3. Electric (5)
  'thundershock',
  'thunderbolt',
  'thunder',
  'thunderwave',
  'voltsurge',
  // 4. Ice (5)
  'icebeam',
  'blizzard',
  'aurorabeam',
  'mist',
  'haze',
  // 5. Grass & Spores & Drains (15)
  'vinewhip',
  'lotuswhip',
  'razorleaf',
  'petaldance',
  'solarbeam',
  'absorb',
  'megadrain',
  'gigadrain',
  'leechlife',
  'leechseed',
  'sleeppowder',
  'poisonpowder',
  'stunspore',
  'spore',
  'growth',
  // 6. Poison & Smoke (8)
  'acid',
  'sludge',
  'sludgebomb',
  'smog',
  'poisongas',
  'toxic',
  'smokescreen',
  'acidarmor',
  // 7. Psychic & Ghost & Utility (15)
  'confusion',
  'psybeam',
  'psychic',
  'psywave',
  'hypnosis',
  'nightshade',
  'dreameater',
  'confuseray',
  'shadowball',
  'meditate',
  'amnesia',
  'barrier',
  'reflect',
  'lightscreen',
  'teleport',
  // 8. Dragon & Heavy Beams (8)
  'hyperbeam',
  'sonicboom',
  'triattack',
  'dragonrage',
  'dragonbreath',
  'dracopulse',
  'outrage',
  'twister',
];

export const ELEMENTAL_KEYS = new Set(ELEMENTAL_LIST);

// ============================================================================
// DISPATCH TABLE (ALL 66 ELEMENTAL MOVES)
// ============================================================================

const HANDLERS = {
  // 1. Fire (4)
  ember: playEmber,
  flamethrower: playFlamethrower,
  firespin: playFirespin,
  fireblast: playFireblast,
  // 2. Water (6)
  watergun: playWatergun,
  hydropump: playHydropump,
  bubble: playBubble,
  bubblebeam: playBubblebeam,
  surf: playSurf,
  waterfall: playWaterfall,
  // 3. Electric (5)
  thundershock: playThundershock,
  thunderbolt: playThunderbolt,
  thunder: playThunder,
  thunderwave: playThunderwave,
  voltsurge: playVoltsurge,
  // 4. Ice (5)
  icebeam: playIcebeam,
  blizzard: playBlizzard,
  aurorabeam: playAurorabeam,
  mist: playMist,
  haze: playHaze,
  // 5. Grass & Spores & Drains (15)
  vinewhip: playVinewhip,
  lotuswhip: playLotuswhip,
  razorleaf: playRazorleaf,
  petaldance: playPetaldance,
  solarbeam: playSolarbeam,
  absorb: playAbsorb,
  megadrain: playMegadrain,
  gigadrain: playGigadrain,
  leechlife: playLeechlife,
  leechseed: playLeechseed,
  sleeppowder: playSleeppowder,
  poisonpowder: playPoisonpowder,
  stunspore: playStunspore,
  spore: playSpore,
  growth: playGrowth,
  // 6. Poison & Smoke (8)
  acid: playAcid,
  sludge: playSludge,
  sludgebomb: playSludgebomb,
  smog: playSmog,
  poisongas: playPoisongas,
  toxic: playToxic,
  smokescreen: playSmokescreen,
  acidarmor: playAcidarmor,
  // 7. Psychic & Ghost & Utility (15)
  confusion: playConfusion,
  psybeam: playPsybeam,
  psychic: playPsychic,
  psywave: playPsywave,
  hypnosis: playHypnosis,
  nightshade: playNightshade,
  dreameater: playDreameater,
  confuseray: playConfuseray,
  shadowball: playShadowball,
  meditate: playMeditate,
  amnesia: playAmnesia,
  barrier: playBarrier,
  reflect: playReflect,
  lightscreen: playLightscreen,
  teleport: playTeleport,
  // 8. Dragon & Heavy Beams (8)
  hyperbeam: playHyperbeam,
  sonicboom: playSonicboom,
  triattack: playTriattack,
  dragonrage: playDragonrage,
  dragonbreath: playDragonbreath,
  dracopulse: playDracopulse,
  outrage: playOutrage,
  twister: playTwister,
};

export function playElementalVfx(ctx, phase, key, fromG, fromC, toG, toC, durScale, animOff, opts = {}) {
  const fn = HANDLERS[key];
  if (!fn) return null;
  void opts;
  return fn(ctx, phase, fromG, fromC, toG, toC, durScale, animOff);
}
