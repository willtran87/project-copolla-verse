#!/usr/bin/env node
/**
 * Dev-only utility to correct moves on exported Copolla-verse save JSON files.
 * Never imported by `src/` or bundled into the game.
 *
 * Usage:
 *   # Replace a move on a species (e.g. Nidokingjoe Tackle -> Thrash):
 *   node scripts/dev-correct-save-moves.mjs --in save.json --out save-fixed.json \
 *     --species nidokingjoe --replace tackle --with thrash
 *
 *   # Backfill missed evolution-level moves (e.g. Kadabrajoe Lv.16 Confusion):
 *   node scripts/dev-correct-save-moves.mjs --in save.json --out save-fixed.json \
 *     --backfill-evo-moves
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPECIES, TM_MOVES } from '../src/data/creatures.js';

function unwrapSaveObject(cloned) {
  const saveObj =
    cloned && typeof cloned === 'object' && cloned.save && typeof cloned.save === 'object'
      ? cloned.save
      : cloned;
  if (!saveObj || typeof saveObj !== 'object') {
    throw new Error('Invalid save JSON object.');
  }
  return saveObj;
}

function collectSaveCreatures(saveObj) {
  const creatures = [];
  if (Array.isArray(saveObj.party)) creatures.push(...saveObj.party);
  if (Array.isArray(saveObj.pcBox)) creatures.push(...saveObj.pcBox);
  if (saveObj.daycare && typeof saveObj.daycare === 'object') {
    if (saveObj.daycare.creature) creatures.push(saveObj.daycare.creature);
    else if (saveObj.daycare.speciesId) creatures.push(saveObj.daycare);
  }
  return creatures.filter((c) => c && typeof c === 'object');
}

/**
 * Look up canonical move metadata by move id (preferring the target species' own moves/learnset).
 * @param {string} speciesId
 * @param {string} moveId
 */
export function resolveMoveTemplate(speciesId, moveId) {
  const sp = SPECIES[speciesId];
  const fromStart = sp?.startMoves?.find((m) => m?.id === moveId);
  if (fromStart) return fromStart;
  const fromMoves = sp?.moves?.find((m) => m?.id === moveId);
  if (fromMoves) return fromMoves;
  const fromLearnset = sp?.learnset?.find((e) => e?.move?.id === moveId)?.move;
  if (fromLearnset) return fromLearnset;
  for (const other of Object.values(SPECIES)) {
    const m =
      other?.startMoves?.find((x) => x?.id === moveId) ||
      other?.learnset?.find((e) => e?.move?.id === moveId)?.move;
    if (m) return m;
  }
  const fromTm = Object.values(TM_MOVES || {}).find((tm) => tm?.move?.id === moveId)?.move;
  return fromTm || null;
}

/**
 * Replace `replaceMoveId` with `withMoveId` on all matching creatures in a save payload
 * (supports either an exported `{ format, save }` wrapper or a raw save object).
 * Returns a cloned object plus `{ updatedCount }`.
 */
export function correctSaveMoves(
  rawJson,
  { speciesId = 'nidokingjoe', replaceMoveId = 'tackle', withMoveId = 'thrash' } = {}
) {
  const cloned = JSON.parse(JSON.stringify(rawJson));
  const saveObj = unwrapSaveObject(cloned);
  const template = resolveMoveTemplate(speciesId, withMoveId);
  if (!template) {
    throw new Error(`Unknown move id "${withMoveId}" for species "${speciesId}".`);
  }

  let updatedCount = 0;
  for (const mon of collectSaveCreatures(saveObj)) {
    if (mon.speciesId !== speciesId || !Array.isArray(mon.moves)) continue;
    const idx = mon.moves.findIndex((m) => m?.id === replaceMoveId);
    if (idx < 0) continue;
    if (mon.moves.some((m) => m?.id === withMoveId)) {
      mon.moves.splice(idx, 1);
    } else {
      const maxPp = Number(template.maxPp) || 20;
      mon.moves[idx] = { ...template, maxPp, pp: maxPp };
    }
    updatedCount += 1;
  }
  return { data: cloned, updatedCount };
}

function collectDirectPreEvolutions(targetSpeciesId) {
  const pres = [];
  for (const pre of Object.values(SPECIES)) {
    if (!pre || !pre.id) continue;
    const links = [];
    if (pre.evolvesTo?.speciesId === targetSpeciesId) {
      links.push({ method: 'level', level: Number(pre.evolvesTo.level) || 0 });
    }
    if (Array.isArray(pre.evolutions)) {
      for (const ev of pre.evolutions) {
        if (ev?.speciesId === targetSpeciesId) {
          links.push({
            method: ev.method || (ev.level ? 'level' : 'other'),
            level: Number(ev.level) || 0,
          });
        }
      }
    }
    if (links.length > 0) pres.push({ pre, links });
  }
  return pres;
}

/**
 * Learnset moves at the levels where this species (or a stone/trade pre-evolution chain) evolves.
 * @param {string} speciesId
 */
export function getEvolutionLevelMovesForSpecies(speciesId) {
  const sp = SPECIES[speciesId];
  if (!sp || !Array.isArray(sp.learnset)) return [];
  const evoLevels = new Set();
  const visited = new Set([speciesId]);
  const queue = [speciesId];
  while (queue.length > 0) {
    const curId = queue.shift();
    for (const { pre, links } of collectDirectPreEvolutions(curId)) {
      let followChain = false;
      for (const link of links) {
        if (link.level > 0) evoLevels.add(link.level);
        else if (link.method === 'trade' || link.method === 'stone') followChain = true;
      }
      if (followChain && !visited.has(pre.id)) {
        visited.add(pre.id);
        queue.push(pre.id);
      }
    }
  }
  if (evoLevels.size === 0) return [];
  const seenMoveIds = new Set();
  const results = [];
  for (const entry of sp.learnset) {
    if (!entry?.move || !evoLevels.has(entry.level)) continue;
    if (seenMoveIds.has(entry.move.id)) continue;
    seenMoveIds.add(entry.move.id);
    results.push({ level: entry.level, move: entry.move });
  }
  return results;
}

/**
 * Backfill moves learned exactly at an evolution level (e.g. Kadabrajoe Lv.16 Confusion)
 * for creatures with an open move slot (< 4 moves) across party, PC box, and daycare.
 * Returns a cloned object plus `{ updatedCount }`.
 */
export function backfillEvolutionMoves(rawJson) {
  const cloned = JSON.parse(JSON.stringify(rawJson));
  const saveObj = unwrapSaveObject(cloned);
  let updatedCount = 0;

  for (const mon of collectSaveCreatures(saveObj)) {
    if (!SPECIES[mon.speciesId] || !Array.isArray(mon.moves)) continue;
    const evoMoves = getEvolutionLevelMovesForSpecies(mon.speciesId);
    if (evoMoves.length === 0) continue;
    const level = Math.max(1, Number.isFinite(Number(mon.level)) ? Number(mon.level) : 1);
    let monUpdated = false;
    for (const { level: evoLevel, move } of evoMoves) {
      if (level < evoLevel) continue;
      if (mon.moves.some((m) => m?.id === move.id)) continue;
      if (mon.moves.length >= 4) break;
      const maxPp = Number(move.maxPp) || 15;
      mon.moves.push({ ...move, maxPp, pp: maxPp });
      monUpdated = true;
    }
    if (monUpdated) updatedCount += 1;
  }

  return { data: cloned, updatedCount };
}

function parseArgs(argv) {
  const opts = {
    inFile: null,
    outFile: null,
    backfillEvoMoves: false,
    speciesId: 'nidokingjoe',
    replaceMoveId: 'tackle',
    withMoveId: 'thrash',
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--in') opts.inFile = argv[++i];
    else if (arg === '--out') opts.outFile = argv[++i];
    else if (arg === '--backfill-evo-moves') opts.backfillEvoMoves = true;
    else if (arg === '--species') opts.speciesId = argv[++i];
    else if (arg === '--replace') opts.replaceMoveId = argv[++i];
    else if (arg === '--with') opts.withMoveId = argv[++i];
  }
  return opts;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.inFile) {
    console.error(
      'Usage:\n' +
        '  node scripts/dev-correct-save-moves.mjs --in <save.json> [--out <fixed.json>] [--species nidokingjoe] [--replace tackle] [--with thrash]\n' +
        '  node scripts/dev-correct-save-moves.mjs --in <save.json> [--out <fixed.json>] --backfill-evo-moves'
    );
    process.exit(1);
  }
  const raw = JSON.parse(fs.readFileSync(opts.inFile, 'utf8'));
  const outPath = opts.outFile || opts.inFile;
  if (opts.backfillEvoMoves) {
    const { data, updatedCount } = backfillEvolutionMoves(raw);
    fs.writeFileSync(outPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log(`Backfilled missed evolution-level moves on ${updatedCount} creature(s) -> ${outPath}`);
  } else {
    const { data, updatedCount } = correctSaveMoves(raw, opts);
    fs.writeFileSync(outPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log(`Updated ${updatedCount} ${opts.speciesId} (${opts.replaceMoveId} -> ${opts.withMoveId}) -> ${outPath}`);
  }
}
