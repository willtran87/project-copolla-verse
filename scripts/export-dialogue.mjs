#!/usr/bin/env node
/**
 * export-dialogue.mjs — dump every player-visible dialogue line for proofreading.
 *
 *   node scripts/export-dialogue.mjs [--out=docs/dialogue-export.txt] [--check]
 *
 * SOURCES
 *   1. Data modules under src/data/ (imported, walked recursively): every string / string array under
 *      a dialogue key (DIALOGUE_KEYS: dialogue*, lines, blockedLines, trade dialogue sets, ...) of
 *      NPCs, story NPCs, trainers (before/after/locked), gym guides, signs, world gates, in-game trades.
 *   2. World builders and game flows (src/world/**, src/flows/**, src/game/**, source TEXT): string
 *      literals inside array literals assigned to the same keys (`dialogue: [...]`, `lines: [...]`,
 *      including both arms of a ternary), plus `blockedMsg = [...]` door messages.
 *
 * GROUPING (by location)
 *   interiorId / roomId -> that room ("TITLE [room_id]"); else `zone`; else the overworld map rect that
 *   contains the entry's x/z; else the table it came from. Code-embedded lines are grouped by the
 *   builder method (`_buildFoo` -> room) or, failing that, by "file › function".
 *   Within a location: one block per speaker/entry, each line on its own row. Text is exported
 *   verbatim (tokens like {PLAYER} / ${...} kept) — this script never edits text.
 *
 * --check: exit 1 if the committed export is out of date (for CI); otherwise writes the file.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, (process.argv.find((a) => a.startsWith('--out=')) || '--out=docs/dialogue-export.txt').slice(6));
const CHECK = process.argv.includes('--check');
const imp = (rel) => import(pathToFileURL(path.join(SRC, rel)).href);
const rel = (abs) => path.relative(ROOT, abs).replace(/\\/g, '/');

const DIALOGUE_KEYS = new Set([
  'dialogue', 'dialogueBefore', 'dialogueAfter', 'dialogueDone', 'dialogueSuccess', 'dialogueLocked',
  'dialogueFail', 'dialogueRefuse', 'lines', 'blockedLines', 'blockedMsg',
  // in-game trade dialogue sets (pokeredTrades.js: dialogue: { prompt, accept, decline, wrongMon, after })
  'prompt', 'accept', 'decline', 'wrongMon', 'after',
]);
const TRADE_SUBKEYS = new Set(['prompt', 'accept', 'decline', 'wrongMon', 'after']);
const SPEAKER_KEYS = ['name', 'npcName', 'blockedSpeaker', 'speaker', 'title', 'label'];

// ---------------------------------------------------------------------------------------------
// Location helpers
// ---------------------------------------------------------------------------------------------
const [I, D, P, G] = await Promise.all([
  imp('data/pokeredInteriorData.js'),
  imp('data/pokeredDungeonData.js'),
  imp('data/pokeredParityData.js'),
  imp('data/pokeredWorldGrid.js'),
]);
const ROOM_TITLE = new Map();
for (const M of [I.POKERED_INTERIORS, D.POKERED_DUNGEONS, P.POKERED_PARITY_MAPS]) {
  for (const [id, spec] of Object.entries(M || {})) ROOM_TITLE.set(id, spec.title || id);
}
const roomLoc = (id) => `${ROOM_TITLE.get(id) || id.replace(/_/g, ' ').toUpperCase()} [${id}]`;
function overworldLoc(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const { tx, tz } = G.worldToTile(x, z);
  const r = G.POKERED_MAP_RECTS.find((m) => tx >= m.tx && tx < m.tx + m.w && tz >= m.tz && tz < m.tz + m.h);
  return r ? r.name : null;
}
function locationOf(obj, fallback) {
  const room = obj.interiorId || obj.roomId || obj.gymId;
  if (typeof room === 'string' && room) return roomLoc(room);
  if (typeof obj.zone === 'string' && obj.zone) return obj.zone;
  const x = obj.x ?? obj.pos?.x;
  const z = obj.z ?? obj.pos?.z;
  return overworldLoc(x, z) || fallback;
}
const speakerOf = (obj) => {
  for (const k of SPEAKER_KEYS) if (typeof obj[k] === 'string' && obj[k]) return obj[k];
  return null;
};

// ---------------------------------------------------------------------------------------------
// Collection
// ---------------------------------------------------------------------------------------------
/** location -> Map(blockKey -> { header, source, rows: [key, text][] }) */
const byLoc = new Map();
const seenText = new Set(); // location|speaker|key|text — de-dupes tables merged into others
let lineCount = 0;
function addLine(location, header, source, key, text) {
  if (typeof text !== 'string' || !text.trim()) return;
  const dk = `${location}\u0000${header}\u0000${key}\u0000${text}`;
  if (seenText.has(dk)) return;
  seenText.add(dk);
  if (!byLoc.has(location)) byLoc.set(location, new Map());
  const blocks = byLoc.get(location);
  const bk = `${header}\u0000${source}`;
  if (!blocks.has(bk)) blocks.set(bk, { header, source, rows: [] });
  blocks.get(bk).rows.push([key, text]);
  lineCount++;
}

// 1. Data modules --------------------------------------------------------------------------------
const SKIP_DATA = /^(creatures|gen1DexExtra|pokeredCryData|pokeredMusicData|pokeredWorldGrid|pokeredDungeonData|pokeredParityData|pokeredInteriorData|types|propsCatalog|items|pokeredGen1Data|kantoEncounters)\.js$/;
const dataFiles = readdirSync(path.join(SRC, 'data')).filter((f) => f.endsWith('.js') && !SKIP_DATA.test(f)).sort();
for (const f of dataFiles) {
  const M = await imp(`data/${f}`);
  const source = `src/data/${f}`;
  const visited = new WeakSet();
  const walk = (v, ctx, tableName, depth) => {
    if (!v || typeof v !== 'object' || depth > 8 || visited.has(v)) return;
    visited.add(v);
    if (Array.isArray(v)) {
      for (const x of v) walk(x, ctx, tableName, depth + 1);
      return;
    }
    // An entry: an object with its own dialogue keys.
    const isEntry = Object.keys(v).some((k) => DIALOGUE_KEYS.has(k) && !TRADE_SUBKEYS.has(k));
    const entryCtx = isEntry ? v : ctx;
    for (const [k, x] of Object.entries(v)) {
      if (DIALOGUE_KEYS.has(k) && !(TRADE_SUBKEYS.has(k) && !ctx)) {
        const owner = TRADE_SUBKEYS.has(k) ? ctx : v;
        if (!owner) continue;
        const loc = locationOf(owner, tableName);
        const who = speakerOf(owner);
        const header = `${who ? `${who}` : '(no speaker)'}${owner.id ? ` · ${owner.id}` : ''}`;
        if (typeof x === 'string') {
          addLine(loc, header, source, k, x);
        } else if (Array.isArray(x)) {
          for (const s of x) {
            if (typeof s === 'string') addLine(loc, header, source, k, s);
          }
        } else if (x && typeof x === 'object' && k === 'dialogue') {
          walk(x, owner, tableName, depth + 1); // trade dialogue set { prompt, accept, ... }
        }
        continue;
      }
      if (x && typeof x === 'object') walk(x, entryCtx, tableName, depth + 1);
    }
  };
  for (const [name, val] of Object.entries(M)) {
    if (typeof val === 'function') continue;
    walk(val, null, `${name} (${f})`, 0);
  }
}

// 2. Builders / flows (source text) -------------------------------------------------------------
function listJs(dir) {
  const abs = path.join(SRC, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.js'))
    .map((f) => path.join(abs, f))
    .sort();
}
const CODE_FILES = [...listJs('world'), ...listJs('flows'), ...listJs('game'), path.join(SRC, 'world', 'interiors.js'), path.join(SRC, 'world', 'overworld.js')]
  .filter((f, i, a) => existsSync(f) && a.indexOf(f) === i);
const KEY_RE = /\b(dialogue|dialogueBefore|dialogueAfter|dialogueDone|dialogueSuccess|dialogueLocked|dialogueFail|lines|blockedLines|blockedMsg)\s*(?::|=(?!=))\s*/g;

/** From `from`, read one expression; return string literals that sit inside an array literal. */
function arrayStringsInExpr(text, from) {
  const out = [];
  let depth = 0;
  let arrDepth = 0;
  const stack = [];
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '/') {
      i = text.indexOf('\n', i);
      if (i < 0) break;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2) + 1;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      let s = '';
      while (j < text.length && text[j] !== c) {
        if (text[j] === '\\') {
          const n = text[j + 1];
          s += n === 'n' ? '\n' : n === 't' ? '\t' : n;
          j += 2;
          continue;
        }
        if (c === '`' && text[j] === '$' && text[j + 1] === '{') {
          // keep ${...} verbatim
          let d = 0;
          const st = j;
          for (; j < text.length; j++) {
            if (text[j] === '{') d++;
            else if (text[j] === '}' && --d === 0) break;
          }
          s += text.slice(st, j + 1);
          j++;
          continue;
        }
        s += text[j++];
      }
      if (arrDepth > 0) out.push(s);
      i = j;
      continue;
    }
    if (c === '(' || c === '[' || c === '{') {
      stack.push(c);
      depth++;
      if (c === '[') arrDepth++;
      continue;
    }
    if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) break;
      const o = stack.pop();
      depth--;
      if (o === '[') arrDepth--;
      continue;
    }
    if (depth === 0 && (c === ',' || c === ';' || c === '\n' && /^\s*[a-zA-Z_$]+\s*[:(]/.test(text.slice(i + 1, i + 60)))) break;
  }
  return out;
}

const isProse = (s) => /[a-zA-Z]/.test(s) && (/\s/.test(s) || /[!?.…]$/.test(s)) && !/^[\w./-]+\.(glb|webp|png|js)$/.test(s);
for (const file of CODE_FILES) {
  const text = readFileSync(file, 'utf8');
  const source = rel(file);
  for (const m of text.matchAll(KEY_RE)) {
    const strings = arrayStringsInExpr(text, m.index + m[0].length).filter(isProse);
    if (!strings.length) continue;
    const before = text.slice(0, m.index);
    const builder = [...before.matchAll(/\n {2}(_build\w+)\s*\(/g)].pop();
    const roomIdLit = [...before.slice(builder ? builder.index : Math.max(0, before.length - 4000)).matchAll(/(?:_createRoomShell|roomId ===|interiorId:|roomId:)\s*\(?\s*'([a-z0-9_]+)'/g)].pop();
    const fn = [...before.matchAll(/\n\s*(?:export\s+)?(?:async\s+)?(?:function\s+)?([A-Za-z_$][\w$]*)\s*\([^)\n]*\)\s*\{/g)].filter((x) => !/^(if|for|while|switch|catch|return)$/.test(x[1])).pop();
    let location;
    if (roomIdLit && ROOM_TITLE.has(roomIdLit[1])) location = roomLoc(roomIdLit[1]);
    else if (builder) location = `${source} › ${builder[1]}`;
    else location = `${source} › ${fn ? fn[1] : '(top level)'}`;
    const near = text.slice(Math.max(0, m.index - 400), m.index);
    const spk = [...near.matchAll(/\b(?:speaker|name|npcName|blockedSpeaker)\s*[:=]\s*(['"`])([^'"`\n]{1,60})\1/g)].pop();
    // No line numbers in headers: they would make --check fail on any unrelated code edit.
    const header = spk ? spk[2] : '(no speaker)';
    for (const s of strings) addLine(location, header, source, m[1], s);
  }
}

// 3. Interior signs / TVs / bookshelves (pokered bg events -> BG_EVENT_DIALOGUES) ------------------
{
  const { BG_EVENT_DIALOGUES } = await imp('world/pokeredInteriorBuilder/entityData.js');
  const source = 'src/world/pokeredInteriorBuilder/entityData.js';
  const used = new Set();
  for (const M of [I.POKERED_INTERIORS, D.POKERED_DUNGEONS, P.POKERED_PARITY_MAPS]) {
    for (const [id, spec] of Object.entries(M)) {
      for (const bg of spec.bgEvents || []) {
        const info = BG_EVENT_DIALOGUES[bg.textId];
        if (!info) continue;
        used.add(bg.textId);
        for (const s of info[1] || []) addLine(roomLoc(id), `${info[0]} (sign ${bg.textId})`, source, 'sign', s);
      }
    }
  }
  for (const [textId, info] of Object.entries(BG_EVENT_DIALOGUES)) {
    if (used.has(textId)) continue;
    for (const s of info[1] || []) addLine('(signs not placed in any room)', `${info[0]} (sign ${textId})`, source, 'sign', s);
  }
}

// ---------------------------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------------------------
const locs = [...byLoc.keys()].sort((a, b) => a.localeCompare(b));
const out = [];
out.push('# Copolla-Verse dialogue export — every player-visible NPC / sign / trainer / story line, by location.');
out.push('# Generated by scripts/export-dialogue.mjs (do not edit by hand; fix the text at its source, then regenerate).');
out.push(`# ${lineCount} lines in ${locs.length} locations. Tokens such as {PLAYER}, {RIVAL} and \${...} are shown verbatim.`);
out.push('');
for (const loc of locs) {
  out.push(`== ${loc} ==`);
  const blocks = [...byLoc.get(loc).values()].sort((a, b) => a.source.localeCompare(b.source) || a.header.localeCompare(b.header));
  for (const b of blocks) {
    out.push(`  [${b.header}]  (${b.source})`);
    for (const [k, t] of b.rows) out.push(`    ${k}: ${t.replace(/\n/g, '\\n')}`);
  }
  out.push('');
}
const body = `${out.join('\n')}\n`;
if (CHECK) {
  const cur = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
  if (cur !== body) {
    console.log(`export-dialogue: ${rel(OUT)} is out of date — run node scripts/export-dialogue.mjs`);
    process.exit(1);
  }
  console.log(`export-dialogue: up to date (${lineCount} lines, ${locs.length} locations)`);
} else {
  writeFileSync(OUT, body);
  console.log(`export-dialogue: wrote ${rel(OUT)} — ${lineCount} lines in ${locs.length} locations`);
}
