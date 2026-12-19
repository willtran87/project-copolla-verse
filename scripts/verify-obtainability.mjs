#!/usr/bin/env node
/**
 * verify-obtainability.mjs — prove every species in SPECIES can be obtained by the player.
 *
 *   node scripts/verify-obtainability.mjs [--verbose] [--json] [--allow=id1,id2]
 *
 * A species counts as obtainable when at least one source gives it:
 *   wild      an encounter slot / pool in KANTO_ENCOUNTER_ZONES or DUNGEON_ENCOUNTER_ZONES
 *   fishing   FISHING_ENCOUNTERS or SUPER_ROD_GROUPS
 *   starter   STARTER_IDS
 *   static    STATIC_ENCOUNTERS (src/data/trainers.js)
 *   prize     PRIZE_CORNER_CATALOG species prizes
 *   trade     POKERED_IN_GAME_TRADES (only once the wanted species is itself obtainable)
 *   link      LINK_TRADE_PAIRS in src/flows/npcEvents.js (either side, once the other is obtainable)
 *   gift      species literals in gift / fossil / dojo / starter / static / prize contexts in the
 *             game source (src/**, excluding trainer-party data and dev/test tooling):
 *               giftSpeciesId: 'x'   createCreatureInstance('x', ...)   speciesId: 'x' near a
 *               gift|fossil|revive|dojo|static|legendary|prize keyword
 *   evolution any evolution (level, stone, trade) from an obtainable species; stone / link-cable
 *             evolutions also need the item id to exist in ITEMS.
 * Sources are combined to a fixed point (trades and evolutions unlock further species).
 *
 * Also reported (and failing): species ids referenced by a source that do not exist in SPECIES.
 *
 * Allowlist: species that are intentionally unobtainable can be listed with a reason in
 * scripts/validation-allowlist.json under "verify-obtainability": { "<speciesId>": "<reason>" },
 * or passed with --allow=id1,id2 for a one-off run. Allowlisted species are printed, not failed.
 *
 * Exit code 0 = every species obtainable and no dangling references; 1 otherwise.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const args = new Set(process.argv.slice(2));
const VERBOSE = args.has('--verbose') || args.has('-v');
const JSON_OUT = args.has('--json');
const cliAllow = new Set(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith('--allow='))
    .flatMap((a) => a.slice('--allow='.length).split(','))
    .map((s) => s.trim())
    .filter(Boolean)
);

const load = (rel) => import(pathToFileURL(path.join(SRC, rel)).href);

const t0 = Date.now();
const [creatures, encounters, trades, trainers, items] = await Promise.all([
  load('data/creatures.js'),
  load('data/kantoEncounters.js'),
  load('data/pokeredTrades.js'),
  load('data/trainers.js'),
  load('data/items.js'),
]);

const { SPECIES, STARTER_IDS = [] } = creatures;
const ITEMS = items.ITEMS || {};
const speciesIds = Object.keys(SPECIES);

/** speciesId -> first reason it became obtainable */
const obtained = new Map();
/** { id, where } for ids that are not species */
const dangling = [];
/** { give, want, where } trades waiting on their wanted species */
const pendingTrades = [];
/** [a, b] link trade pairs */
const linkPairs = [];

function grant(id, reason, where = reason) {
  if (!id) return false;
  if (!SPECIES[id]) {
    dangling.push({ id, where });
    return false;
  }
  if (obtained.has(id)) return false;
  obtained.set(id, reason);
  return true;
}

// --- structured data sources ---------------------------------------------------------------------
function addZone(kind, zone) {
  const where = `${kind}:${zone?.id ?? '?'}`;
  for (const slot of zone?.slots || []) grant(slot?.speciesId, where);
  for (const id of zone?.pool || []) grant(typeof id === 'string' ? id : id?.speciesId, where);
}
for (const zone of encounters.KANTO_ENCOUNTER_ZONES || []) addZone('wild', zone);
for (const zone of encounters.DUNGEON_ENCOUNTER_ZONES || []) addZone('wild', zone);

function addFishing(group, entries) {
  const list = Array.isArray(entries) ? entries : Object.values(entries || {}).flat();
  for (const e of list) grant(e?.speciesId, `fishing:${group}`);
}
for (const [rod, entries] of Object.entries(encounters.FISHING_ENCOUNTERS || {})) addFishing(rod, entries);
for (const [grp, entries] of Object.entries(encounters.SUPER_ROD_GROUPS || {})) addFishing(`super_rod/${grp}`, entries);

for (const id of STARTER_IDS) grant(id, 'starter');
for (const s of trainers.STATIC_ENCOUNTERS || []) grant(s?.speciesId, `static:${s?.id}`);
for (const p of trades.PRIZE_CORNER_CATALOG || []) {
  if (p?.speciesId) grant(p.speciesId, `prize:${p.id}`);
}
for (const tr of trades.POKERED_IN_GAME_TRADES || []) {
  const where = `trade:${tr?.id}`;
  for (const id of [tr?.giveSpeciesId, tr?.wantSpeciesId]) {
    if (id && !SPECIES[id]) dangling.push({ id, where });
  }
  if (tr?.giveSpeciesId) pendingTrades.push({ give: tr.giveSpeciesId, want: tr.wantSpeciesId, where });
}

// --- source scan: link trades + gifts ------------------------------------------------------------
const EXCLUDED_FILES = new Set(
  [
    // Trainer parties (opponents, not player sources) and species/cry/dex data.
    'data/trainers.js',
    'data/pokeredAllTrainers.js',
    'data/pokeredRouteTrainers.js',
    'data/pokeredInteriorExtras.js',
    'data/pokeredGen1Data.js',
    'data/gen1DexExtra.js',
    'data/pokeredCryData.js',
    'data/creatures.js',
    'data/kantoEncounters.js',
    'data/pokeredTrades.js',
    // Test-mode helpers that can spawn any species.
    'game/testApi.js',
    'game/testHooks.js',
  ].map((p) => path.normalize(p))
);
const EXCLUDED_DIRS = ['dev'].map((d) => path.join(SRC, d) + path.sep);

function listJs(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (!EXCLUDED_DIRS.some((d) => (full + path.sep).startsWith(d))) listJs(full, out);
    } else if (ent.name.endsWith('.js')) {
      out.push(full);
    }
  }
  return out;
}

const GIFT_KEYWORDS = /\b(gift\w*|fossil\w*|revive\w*|dojo\w*|static\w*|legendary|prize\w*)\b/i;
const RE_GIFT_ID = /giftSpeciesId\s*:\s*['"]([a-z0-9_]+)['"]/g;
const RE_CREATE = /createCreatureInstance\(\s*['"]([a-z0-9_]+)['"]/g;
const RE_SPECIES_LIT = /speciesId\s*:\s*['"]([a-z0-9_]+)['"]/g;
const CONTEXT_BEFORE = 6;
const CONTEXT_AFTER = 1;

const giftHits = [];
for (const file of listJs(SRC)) {
  const rel = path.relative(SRC, file);
  if (EXCLUDED_FILES.has(path.normalize(rel))) continue;
  const text = fs.readFileSync(file, 'utf8');

  if (rel === path.normalize('flows/npcEvents.js')) {
    const m = /LINK_TRADE_PAIRS\s*=\s*\[([\s\S]*?)\n\];/.exec(text);
    if (m) {
      for (const pair of m[1].matchAll(/\[\s*['"]([a-z0-9_]+)['"]\s*,\s*['"]([a-z0-9_]+)['"]\s*\]/g)) {
        linkPairs.push([pair[1], pair[2]]);
      }
    }
  }

  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
    const where = `gift:${rel.replace(/\\/g, '/')}:${i + 1}`;
    for (const m of line.matchAll(RE_GIFT_ID)) giftHits.push({ id: m[1], where });
    if (!/\bparty\s*:/.test(line)) {
      for (const m of line.matchAll(RE_CREATE)) giftHits.push({ id: m[1], where });
    }
    if (RE_SPECIES_LIT.test(line)) {
      RE_SPECIES_LIT.lastIndex = 0;
      const ctx = lines.slice(Math.max(0, i - CONTEXT_BEFORE), i + 1 + CONTEXT_AFTER).join('\n');
      if (GIFT_KEYWORDS.test(ctx) && !/\bparty\s*:/.test(ctx)) {
        for (const m of line.matchAll(RE_SPECIES_LIT)) giftHits.push({ id: m[1], where });
      }
    }
    RE_SPECIES_LIT.lastIndex = 0;
  });
}
for (const hit of giftHits) grant(hit.id, hit.where);
for (const [a, b] of linkPairs) {
  for (const id of [a, b]) if (!SPECIES[id]) dangling.push({ id, where: 'link:LINK_TRADE_PAIRS' });
}

// --- fixed point: trades, link trades, evolutions -----------------------------------------------
const missingEvoItems = new Map();
let changed = true;
while (changed) {
  changed = false;
  for (const tr of pendingTrades) {
    if (!obtained.has(tr.give) && (!tr.want || obtained.has(tr.want))) {
      if (grant(tr.give, `${tr.where} (for ${tr.want || 'nothing'})`)) changed = true;
    }
  }
  for (const [a, b] of linkPairs) {
    if (obtained.has(a) && !obtained.has(b) && grant(b, `link:${a}`)) changed = true;
    if (obtained.has(b) && !obtained.has(a) && grant(a, `link:${b}`)) changed = true;
  }
  for (const from of [...obtained.keys()]) {
    const sp = SPECIES[from];
    const evos = Array.isArray(sp?.evolutions) && sp.evolutions.length
      ? sp.evolutions
      : sp?.evolvesTo
        ? [{ method: 'level', ...sp.evolvesTo }]
        : [];
    for (const ev of evos) {
      const to = ev?.speciesId;
      if (!to || obtained.has(to)) continue;
      if (!SPECIES[to]) {
        dangling.push({ id: to, where: `evolution:${from}` });
        continue;
      }
      const needsItem = ev.method === 'stone' || ev.method === 'trade' || ev.method === 'item';
      if (needsItem && ev.stone && !ITEMS[ev.stone]) {
        missingEvoItems.set(`${from}->${to}`, ev.stone);
        continue;
      }
      const how = ev.method === 'level' ? `Lv.${ev.level ?? '?'}` : ev.stone || ev.method;
      if (grant(to, `evolution:${from} (${how})`)) changed = true;
    }
  }
}

// --- report ---------------------------------------------------------------------------------------
let fileAllow = {};
try {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'validation-allowlist.json'), 'utf8'));
  fileAllow = raw?.['verify-obtainability'] || {};
} catch {
  fileAllow = {};
}
const allowed = (id) => cliAllow.has(id) || Object.prototype.hasOwnProperty.call(fileAllow, id);

const unobtainable = speciesIds.filter((id) => !obtained.has(id));
const failing = unobtainable.filter((id) => !allowed(id));
const allowedMissing = unobtainable.filter((id) => allowed(id));
const uniqueDangling = [...new Map(dangling.map((d) => [`${d.id}@${d.where}`, d])).values()];

const bySource = {};
for (const reason of obtained.values()) {
  const kind = reason.split(':')[0];
  bySource[kind] = (bySource[kind] || 0) + 1;
}

if (JSON_OUT) {
  console.log(
    JSON.stringify(
      {
        species: speciesIds.length,
        obtainable: obtained.size,
        bySource,
        unobtainable,
        allowlisted: allowedMissing,
        dangling: uniqueDangling,
        missingEvolutionItems: Object.fromEntries(missingEvoItems),
        sources: Object.fromEntries(obtained),
      },
      null,
      2
    )
  );
} else {
  console.log(`verify-obtainability: ${obtained.size}/${speciesIds.length} species obtainable (${Date.now() - t0} ms)`);
  console.log(`  first source by kind: ${Object.entries(bySource).map(([k, n]) => `${k}=${n}`).join(', ')}`);
  console.log(`  link trade pairs found: ${linkPairs.length}`);
  if (VERBOSE) {
    for (const id of speciesIds) console.log(`  ${obtained.has(id) ? 'OK  ' : 'MISS'} ${id.padEnd(16)} ${obtained.get(id) || ''}`);
  } else {
    const giftOnly = [...obtained].filter(([, r]) => r.startsWith('gift:'));
    if (giftOnly.length) {
      console.log('  obtained only via source scan (audit these):');
      for (const [id, r] of giftOnly) console.log(`    ${id.padEnd(16)} ${r}`);
    }
  }
  for (const [edge, item] of missingEvoItems) console.log(`  WARN evolution ${edge} needs unknown item '${item}'`);
  if (allowedMissing.length) {
    console.log(`  allowlisted unobtainable (${allowedMissing.length}):`);
    for (const id of allowedMissing) console.log(`    ${id}  ${fileAllow[id] || '(--allow)'}`);
  }
  if (uniqueDangling.length) {
    console.log(`  FAIL ${uniqueDangling.length} reference(s) to species ids that do not exist:`);
    for (const d of uniqueDangling) console.log(`    '${d.id}' at ${d.where}`);
  }
  if (failing.length) {
    console.log(`  FAIL ${failing.length} unobtainable species:`);
    for (const id of failing) console.log(`    ${id}  (#${SPECIES[id]?.number ?? '?'} ${SPECIES[id]?.name ?? ''})`);
  }
  if (!failing.length && !uniqueDangling.length) console.log('  OK every species has at least one source.');
}

process.exit(failing.length || uniqueDangling.length ? 1 : 0);
