#!/usr/bin/env node
/**
 * Compile verbatim Game Boy cries and missing BGM tracks from pret/pokered ASM
 * into:
 *   - src/data/pokeredCryData.js (POKERED_CRY_DATA + POKERED_BASE_CRIES)
 *   - src/data/pokeredMusicData.js (appends any missing tracks without touching existing ones)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPECIES } from '../src/data/creatures.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, 'scripts', 'pokered_cache');

const SEMITONES = {
  C_: 0, 'C#': 1, D_: 2, 'D#': 3, E_: 4, F_: 5,
  'F#': 6, G_: 7, 'G#': 8, A_: 9, 'A#': 10, B_: 11,
};

const DRUM_MAP = {
  9: 'S',
  10: 'M',
  11: 'L',
  12: 'K',
  13: 'M',
  14: 'H',
  16: 'O',
  17: 'S',
  18: 'M',
  19: 'L',
};

function parseAsmInt(tok) {
  const s = String(tok).trim();
  if (s.startsWith('$')) return parseInt(s.slice(1), 16);
  if (s.startsWith('%')) return parseInt(s.slice(1), 2);
  return parseInt(s, 10);
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

// ---------------------------------------------------------------------------
// 1. Compile POKERED_CRY_DATA & POKERED_BASE_CRIES
// ---------------------------------------------------------------------------
function parsePokedexConstants(filePath) {
  const map = new Map();
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  let val = 0;
  for (const raw of lines) {
    const line = raw.split(';')[0].trim();
    if (!line) continue;
    const defMatch = line.match(/^const_def(?:\s+(\S+))?/);
    if (defMatch) {
      val = defMatch[1] ? parseAsmInt(defMatch[1]) : 0;
      continue;
    }
    const cMatch = line.match(/^const\s+([A-Z0-9_]+)/);
    if (cMatch) {
      map.set(cMatch[1], val);
      val += 1;
    }
  }
  return map;
}

function parseDexOrder(filePath, dexConstMap) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const list = [];
  for (const raw of lines) {
    const line = raw.split(';')[0].trim();
    const m = line.match(/^db\s+([A-Z0-9_]+|0)$/);
    if (!m) continue;
    const sym = m[1];
    if (sym === '0') {
      list.push(0);
    } else if (dexConstMap.has(sym)) {
      list.push(dexConstMap.get(sym));
    } else {
      throw new Error(`Unknown dex constant in dex_order.asm: ${sym}`);
    }
  }
  return list;
}

function parseCryData(filePath) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const entries = [];
  for (const raw of lines) {
    const line = raw.split(';')[0].trim();
    const m = line.match(/^mon_cry\s+SFX_CRY_([0-9A-F]{2})\s*,\s*(\S+)\s*,\s*(\S+)/i);
    if (!m) continue;
    entries.push({
      baseCry: parseInt(m[1], 16),
      pitch: parseAsmInt(m[2]) & 0xff,
      length: parseAsmInt(m[3]) & 0xff,
    });
  }
  return entries;
}

function parseBaseCryFile(filePath, baseId) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const sections = {};
  let current = null;

  for (const raw of lines) {
    const line = raw.split(';')[0].trim();
    if (!line) continue;
    const labelMatch = line.match(/^([A-Za-z0-9_]+):$/);
    if (labelMatch) {
      current = labelMatch[1];
      sections[current] = [];
      continue;
    }
    if (current) {
      sections[current].push(line);
    }
  }

  const expandChannel = (label, isNoise) => {
    const cmds = sections[label];
    if (!cmds) return { duty: [2, 2, 2, 2], notes: [] };
    let duty = [2, 2, 2, 2];
    const notes = [];
    let idx = 0;
    let loopRemaining = null;

    while (idx < cmds.length) {
      const line = cmds[idx];
      if (line.startsWith('duty_cycle_pattern ')) {
        duty = line.slice('duty_cycle_pattern '.length).split(',').map((s) => parseAsmInt(s));
      } else if (line.startsWith('duty_cycle ')) {
        const d = parseAsmInt(line.slice('duty_cycle '.length));
        duty = [d, d, d, d];
      } else if (!isNoise && line.startsWith('square_note ')) {
        const [len, vol, env, freq] = line.slice('square_note '.length).split(',').map((s) => parseAsmInt(s));
        notes.push([len, vol, env, freq]);
      } else if (isNoise && line.startsWith('noise_note ')) {
        const [len, vol, env, poly] = line.slice('noise_note '.length).split(',').map((s) => parseAsmInt(s));
        notes.push([len, vol, env, poly]);
      } else if (line.startsWith('sound_loop ')) {
        const parts = line.slice('sound_loop '.length).split(',').map((s) => s.trim());
        const count = parseAsmInt(parts[0]);
        if (count > 1) {
          if (loopRemaining === null) loopRemaining = count - 1;
          if (loopRemaining > 0) {
            loopRemaining -= 1;
            idx = 0;
            continue;
          }
        }
      } else if (line === 'sound_ret') {
        break;
      }
      idx += 1;
    }
    return isNoise ? notes : { duty, notes };
  };

  const hex = baseId.toString(16).toUpperCase().padStart(2, '0');
  const prefix = `SFX_Cry${hex}_1`;
  return {
    id: baseId,
    ch5: expandChannel(`${prefix}_Ch5`, false),
    ch6: expandChannel(`${prefix}_Ch6`, false),
    ch8: expandChannel(`${prefix}_Ch8`, true),
  };
}

function compileCries() {
  const dexConsts = parsePokedexConstants(path.join(CACHE_DIR, 'constants', 'pokedex_constants.asm'));
  const dexOrder = parseDexOrder(path.join(CACHE_DIR, 'data', 'pokemon', 'dex_order.asm'), dexConsts);
  const cryEntries = parseCryData(path.join(CACHE_DIR, 'data', 'pokemon', 'cries.asm'));

  if (dexOrder.length !== cryEntries.length) {
    throw new Error(`dex_order (${dexOrder.length}) !== CryData (${cryEntries.length})`);
  }

  const dexToSpeciesId = new Map();
  for (const sp of Object.values(SPECIES)) {
    dexToSpeciesId.set(Number(sp.number), sp.id);
  }

  const byDex = new Map();
  for (let i = 0; i < dexOrder.length; i++) {
    const dex = dexOrder[i];
    if (dex <= 0) continue;
    if (!byDex.has(dex)) {
      byDex.set(dex, { dex, ...cryEntries[i] });
    }
  }

  const cryData = {};
  for (let dex = 1; dex <= 151; dex++) {
    const speciesId = dexToSpeciesId.get(dex);
    const entry = byDex.get(dex);
    if (!speciesId || !entry) {
      throw new Error(`Missing species or cry for dex #${dex}`);
    }
    cryData[speciesId] = entry;
  }

  const baseCries = [];
  for (let id = 0; id <= 0x25; id++) {
    const hex = id.toString(16).padStart(2, '0');
    const filePath = path.join(CACHE_DIR, 'audio', 'sfx', `cry${hex}_1.asm`);
    baseCries.push(parseBaseCryFile(filePath, id));
  }

  const outLines = [
    '// Auto-generated verbatim from pret/pokered data/pokemon/cries.asm + audio/sfx/cry*_1.asm',
    '// Compiled by scripts/compile-pokered-audio.mjs',
    '',
    'export const POKERED_CRY_DATA = {',
    ...Object.entries(cryData).map(
      ([id, c]) => `  ${id}: { dex: ${c.dex}, baseCry: ${c.baseCry}, pitch: ${c.pitch}, length: ${c.length} },`
    ),
    '};',
    '',
    'export const POKERED_BASE_CRIES = [',
    ...baseCries.map((b) => `  ${JSON.stringify(b)},`),
    '];',
    '',
  ];

  const outPath = path.join(ROOT, 'src', 'data', 'pokeredCryData.js');
  fs.writeFileSync(outPath, outLines.join('\n'), 'utf8');
  return { count: Object.keys(cryData).length, baseCount: baseCries.length };
}

// ---------------------------------------------------------------------------
// 2. Compile missing pret/pokered BGM tracks into src/data/pokeredMusicData.js
// ---------------------------------------------------------------------------
function parseMusicAsm(filePath, channelConfigs) {
  const rawLines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const channelsRaw = {};
  let currentCh = null;
  let currentScope = '';

  for (const raw of rawLines) {
    const line = raw.split(';')[0].trim();
    if (!line) continue;

    const chMatch = line.match(/^Music_[A-Za-z0-9_]+_Ch(\d+)::$/);
    if (chMatch) {
      currentCh = Number(chMatch[1]);
      currentScope = line.replace(/:+$/, '');
      if (!channelsRaw[currentCh]) {
        channelsRaw[currentCh] = { cmds: [], labels: {} };
      }
      channelsRaw[currentCh].labels[currentScope] = 0;
      continue;
    }

    if (!currentCh) continue;

    if (line.endsWith(':')) {
      const lbl = line.slice(0, -1).trim();
      channelsRaw[currentCh].labels[lbl] = channelsRaw[currentCh].cmds.length;
      continue;
    }

    channelsRaw[currentCh].cmds.push(line);
  }

  const runChannel = (chNum) => {
    const ch = channelsRaw[chNum];
    if (!ch) return null;
    const { cmds, labels } = ch;
    const isWave = chNum === 3;
    const isNoise = chNum === 4;

    let pc = 0;
    let speed = 12;
    let octave = 4;
    let tempo = null;
    let ticks = 0;
    let loopTick = null;
    let hasInfiniteLoop = false;
    const callStack = [];
    const loopCounts = new Map();
    const topLevelTicksByPc = new Map();
    const events = [];
    const MAX_STEPS = 200000;
    let guard = 0;

    while (pc < cmds.length && guard++ < MAX_STEPS) {
      if (callStack.length === 0 && !topLevelTicksByPc.has(pc)) {
        topLevelTicksByPc.set(pc, ticks);
      }
      const line = cmds[pc];
      const spaceIdx = line.search(/\s/);
      const op = spaceIdx === -1 ? line : line.slice(0, spaceIdx);
      const argsStr = spaceIdx === -1 ? '' : line.slice(spaceIdx + 1).trim();
      const args = argsStr ? argsStr.split(',').map((s) => s.trim()) : [];

      if (op === 'tempo') {
        if (tempo === null) tempo = parseAsmInt(args[0]);
      } else if (op === 'note_type') {
        speed = parseAsmInt(args[0]);
      } else if (op === 'drum_speed') {
        speed = parseAsmInt(args[0]);
      } else if (op === 'octave') {
        octave = parseAsmInt(args[0]);
      } else if (op === 'note' && !isNoise) {
        const semi = SEMITONES[args[0]];
        if (semi === undefined) throw new Error(`Unknown note "${args[0]}" in ${filePath}`);
        const len = parseAsmInt(args[1]);
        const dur = len * speed;
        const midi = (octave + (isWave ? 1 : 2)) * 12 + semi;
        events.push([midi, dur]);
        ticks += dur;
      } else if (op === 'drum_note' && isNoise) {
        const id = parseAsmInt(args[0]);
        const len = parseAsmInt(args[1]);
        const dur = len * speed;
        const sym = DRUM_MAP[id] ?? 'S';
        events.push([sym, dur]);
        ticks += dur;
      } else if (op === 'rest') {
        const len = parseAsmInt(args[0]);
        const dur = len * speed;
        events.push([0, dur]);
        ticks += dur;
      } else if (op === 'sound_call') {
        const target = labels[args[0]];
        if (target === undefined) throw new Error(`Missing label ${args[0]} in Ch${chNum}`);
        callStack.push(pc + 1);
        pc = target;
        continue;
      } else if (op === 'sound_loop') {
        const count = parseAsmInt(args[0]);
        const target = labels[args[1]];
        if (target === undefined) throw new Error(`Missing loop label ${args[1]} in Ch${chNum}`);
        if (count === 0) {
          hasInfiniteLoop = true;
          loopTick = topLevelTicksByPc.get(target) ?? 0;
          break;
        }
        const key = pc;
        const rem = loopCounts.has(key) ? loopCounts.get(key) : count - 1;
        if (rem > 0) {
          loopCounts.set(key, rem - 1);
          pc = target;
          continue;
        } else {
          loopCounts.delete(key);
        }
      } else if (op === 'sound_ret') {
        if (callStack.length > 0) {
          pc = callStack.pop();
          continue;
        }
        break;
      }
      pc += 1;
    }

    // Merge consecutive rests for compact output
    const merged = [];
    for (const [val, dur] of events) {
      if (val === 0 && merged.length > 0 && merged[merged.length - 1][0] === 0) {
        merged[merged.length - 1][1] += dur;
      } else {
        merged.push([val, dur]);
      }
    }

    return { tempo, loopTick, hasInfiniteLoop, events: merged, totalTicks: ticks };
  };

  const parsedCh1 = runChannel(1);
  const parsedCh2 = runChannel(2);
  const parsedCh3 = runChannel(3);
  const parsedCh4 = runChannel(4);

  const tempo = parsedCh1?.tempo ?? parsedCh2?.tempo ?? 144;
  const activeMelodic = [
    parsedCh1 ? { ...channelConfigs[1], parsed: parsedCh1 } : null,
    parsedCh2 ? { ...channelConfigs[2], parsed: parsedCh2 } : null,
    parsedCh3 ? { ...channelConfigs[3], parsed: parsedCh3 } : null,
  ].filter(Boolean);

  const hasDrums = parsedCh4 && parsedCh4.events.some(([sym]) => sym !== 0);
  const noLoop = !activeMelodic.some((c) => c.parsed.hasInfiniteLoop);
  const loopTick = activeMelodic.find((c) => c.parsed.loopTick !== null)?.parsed.loopTick ?? 0;

  let gcdSpeed = 0;
  for (const c of activeMelodic) {
    for (const [, dur] of c.parsed.events) gcdSpeed = gcd(gcdSpeed, dur);
  }
  if (hasDrums) {
    for (const [, dur] of parsedCh4.events) gcdSpeed = gcd(gcdSpeed, dur);
  }
  gcdSpeed = gcdSpeed || 12;

  return {
    tempo,
    gcdSpeed,
    loopTick,
    noLoop,
    channels: activeMelodic.map((c) => ({
      inst: c.inst,
      gain: c.gain,
      events: c.parsed.events,
    })),
    drums: hasDrums ? parsedCh4.events : null,
  };
}

const MISSING_TRACKS = [
  {
    key: 'dungeon3',
    asm: 'dungeon3.asm',
    channels: {
      1: { inst: 'pulse50', gain: 0.072 },
      2: { inst: 'brass', gain: 0.095 },
      3: { inst: 'gbaBass', gain: 0.105 },
    },
  },
  {
    key: 'jigglypuff',
    asm: 'jigglypuffsong.asm',
    channels: {
      1: { inst: 'pulse50', gain: 0.072 },
      2: { inst: 'flute', gain: 0.09 },
    },
  },
  {
    key: 'museumGuy',
    asm: 'museumguy.asm',
    drumGain: 0.78,
    channels: {
      1: { inst: 'pulse50', gain: 0.072 },
      2: { inst: 'brass', gain: 0.095 },
      3: { inst: 'gbaBass', gain: 0.105 },
    },
  },
  {
    key: 'unusedSong',
    asm: 'unusedsong.asm',
    channels: {
      1: { inst: 'pulse50', gain: 0.072 },
      2: { inst: 'flute', gain: 0.09 },
    },
  },
];

function formatTrackBlock(spec, data) {
  const lines = [
    `  // ${spec.asm} (tempo ${data.tempo}, gcdSpeed ${data.gcdSpeed}, loopTick ${data.loopTick})`,
    `  ${spec.key}: {`,
    `    tempo: ${data.tempo},`,
    `    gcdSpeed: ${data.gcdSpeed},`,
    `    loopTick: ${data.loopTick},`,
  ];
  if (data.noLoop) lines.push(`    noLoop: true,`);
  if (data.drums && spec.drumGain !== undefined) lines.push(`    drumGain: ${spec.drumGain},`);
  lines.push(`    channels: [`);
  for (const ch of data.channels) {
    lines.push(`      { inst: '${ch.inst}', gain: ${ch.gain}, events: ${JSON.stringify(ch.events)} },`);
  }
  lines.push(`    ],`);
  if (data.drums) {
    lines.push(`    drums: ${JSON.stringify(data.drums)},`);
  }
  lines.push(`  },`);
  return lines.join('\n');
}

async function compileMissingMusic() {
  const musicPath = path.join(ROOT, 'src', 'data', 'pokeredMusicData.js');
  const existingText = fs.readFileSync(musicPath, 'utf8');
  const { POKERED_MUSIC_DATA } = await import(pathToFileURLSafe(musicPath));
  const existingKeys = new Set(Object.keys(POKERED_MUSIC_DATA));

  const blocks = [];
  const added = [];
  for (const spec of MISSING_TRACKS) {
    if (existingKeys.has(spec.key)) continue;
    const asmPath = path.join(CACHE_DIR, 'audio', 'music', spec.asm);
    const parsed = parseMusicAsm(asmPath, spec.channels);
    blocks.push(formatTrackBlock(spec, parsed));
    added.push(spec.key);
  }

  if (blocks.length > 0) {
    const closeIdx = existingText.lastIndexOf('};');
    if (closeIdx === -1) throw new Error('Could not find closing }; in pokeredMusicData.js');
    const updated = existingText.slice(0, closeIdx) + blocks.join('\n') + '\n};\n';
    fs.writeFileSync(musicPath, updated, 'utf8');
  }

  return { existing: existingKeys.size, added };
}

function pathToFileURLSafe(p) {
  return new URL(`file:///${path.resolve(p).replace(/\\/g, '/')}`).href;
}

const cryRes = compileCries();
const musicRes = await compileMissingMusic();
console.log(
  `[compile-pokered-audio] Cries: ${cryRes.count}/151 (${cryRes.baseCount} base cries); Music: ${musicRes.existing} existing + ${musicRes.added.length} added (${musicRes.added.join(', ') || 'none'})`
);
