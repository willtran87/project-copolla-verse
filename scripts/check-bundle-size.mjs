#!/usr/bin/env node
/**
 * Bundle size budget. Run after `vite build`:
 *
 *   node scripts/check-bundle-size.mjs [--dist dist] [--json]
 *
 * The build folder defaults to $COPOLLA_OUT_DIR (same variable vite.config.js builds into),
 * else dist/. Exits 1 when any budget below is exceeded. Budgets are raw (minified,
 * uncompressed) bytes unless marked gzip. They were set on 2026-12-19 from the then-current build
 * plus ~10% headroom; when a PR legitimately needs more, raise the number here in the same PR and
 * say why.
 *
 *   Budget                        Limit        Measured at set time
 *   ----------------------------  -----------  ---------------------------------------------
 *   BOOT_JS_MAX                   2,065,000    1,877,103  entry <script> + all <link rel=modulepreload>
 *                                                         (3,505,497 before world/interiors/overlays
 *                                                         became lazy during the main.js split;
 *                                                         2,033,021 before three tree-shaking + lazy
 *                                                         loaders)
 *   BOOT_JS_GZIP_MAX                488,000      443,532  same set, gzip -9 (486,519 before)
 *   THREE_VENDOR_MAX                649,000      589,997  three-vendor-*.js (764,973 before the
 *                                                         OrbitControls/loaders split, 694,972 before
 *                                                         battle VFX stopped passing the THREE
 *                                                         namespace around as a value; must not regress)
 *   THREE_LOADERS_MAX                57,000       52,052  three-loaders-*.js (GLTF + DRACO + SkeletonUtils),
 *                                                         now imported dynamically, so not boot
 *   APP_CHUNK_MAX                   425,000      386,160  any other single JS chunk (largest:
 *                                                         pokered-world-data)
 *   CSS_FILE_MAX                     86,000       78,538  any single CSS file
 *
 * "Boot" = what index.html makes the browser download before the game can start. Dev-viewer
 * chunks (/dev/ pages) only count toward the per-chunk limits.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const BUDGETS = Object.freeze({
  BOOT_JS_MAX: 2_065_000,
  BOOT_JS_GZIP_MAX: 488_000,
  THREE_VENDOR_MAX: 649_000,
  THREE_LOADERS_MAX: 57_000,
  APP_CHUNK_MAX: 425_000,
  CSS_FILE_MAX: 86_000,
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const repoRoot = path.resolve(__dirname, '..');
  const args = { dist: path.resolve(repoRoot, process.env.COPOLLA_OUT_DIR || 'dist'), json: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dist') args.dist = path.resolve(argv[++i]);
    else if (argv[i] === '--json') args.json = true;
  }
  return args;
}

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;

/** Chunk name without the Vite content hash: "three-vendor-DktYVxeZ.js" -> "three-vendor". */
export function chunkBaseName(file) {
  return path.basename(file).replace(/-[A-Za-z0-9_-]{8}\.(js|css)$/, '');
}

export function bootScripts(indexHtml) {
  const refs = new Set();
  const re = /<(script|link)\b[^>]*>/g;
  let m;
  while ((m = re.exec(indexHtml))) {
    const tag = m[0];
    const isModuleScript = m[1] === 'script' && /type=["']module["']/.test(tag);
    const isPreload = m[1] === 'link' && /rel=["']modulepreload["']/.test(tag);
    if (!isModuleScript && !isPreload) continue;
    const src = /(?:src|href)=["']([^"']+)["']/.exec(tag)?.[1];
    if (!src || /^(https?:)?\/\//.test(src)) continue;
    refs.add(src.replace(/^\.?\//, ''));
  }
  return [...refs];
}

export function checkBundle(distDir, budgets = BUDGETS) {
  const assetsDir = path.join(distDir, 'assets');
  const indexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexPath) || !fs.existsSync(assetsDir)) {
    throw new Error(`No build found in ${distDir} (run \`npm run build\` first)`);
  }
  const failures = [];
  const rows = [];

  const boot = bootScripts(fs.readFileSync(indexPath, 'utf8'));
  let bootRaw = 0;
  let bootGz = 0;
  for (const rel of boot) {
    const buf = fs.readFileSync(path.join(distDir, rel));
    bootRaw += buf.length;
    bootGz += zlib.gzipSync(buf, { level: 9 }).length;
  }
  rows.push({ check: 'boot JS (raw)', size: bootRaw, limit: budgets.BOOT_JS_MAX });
  rows.push({ check: 'boot JS (gzip)', size: bootGz, limit: budgets.BOOT_JS_GZIP_MAX });

  const files = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js') || f.endsWith('.css'));
  for (const file of files) {
    const size = fs.statSync(path.join(assetsDir, file)).size;
    const base = chunkBaseName(file);
    let limit;
    if (file.endsWith('.css')) limit = budgets.CSS_FILE_MAX;
    else if (base === 'three-vendor') limit = budgets.THREE_VENDOR_MAX;
    else if (base === 'three-loaders') limit = budgets.THREE_LOADERS_MAX;
    else limit = budgets.APP_CHUNK_MAX;
    rows.push({ check: `assets/${file}`, size, limit, boot: boot.includes(`assets/${file}`) });
  }

  for (const row of rows) {
    if (row.size > row.limit) failures.push(row);
  }
  return { boot, bootRaw, bootGz, rows, failures };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  let result;
  try {
    result = checkBundle(args.dist);
  } catch (err) {
    console.error(`check-bundle-size: ${err.message}`);
    process.exit(1);
  }
  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    const interesting = result.rows
      .filter((r) => !r.check.startsWith('assets/') || r.size > r.limit * 0.5 || r.boot)
      .sort((a, b) => b.size - a.size);
    console.log('Bundle budget (size / limit):');
    for (const r of interesting) {
      const pct = ((r.size / r.limit) * 100).toFixed(0).padStart(3);
      const flag = r.size > r.limit ? 'FAIL' : 'ok  ';
      console.log(`  ${flag} ${pct}%  ${kb(r.size).padStart(10)} / ${kb(r.limit).padStart(10)}  ${r.check}${r.boot ? ' [boot]' : ''}`);
    }
  }
  if (result.failures.length) {
    console.error(`\ncheck-bundle-size: ${result.failures.length} budget(s) exceeded:`);
    for (const f of result.failures) {
      console.error(`  ${f.check}: ${f.size} bytes > ${f.limit} (+${f.size - f.limit})`);
    }
    console.error('If the growth is intended, raise the budget in scripts/check-bundle-size.mjs and explain why.');
    process.exit(1);
  }
  // stderr in --json mode so stdout stays parseable JSON.
  (args.json ? console.error : console.log)('\ncheck-bundle-size: all budgets met.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
