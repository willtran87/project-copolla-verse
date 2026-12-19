#!/usr/bin/env node
/**
 * Species-model visual regression (wrapper around tests/e2e/visual.spec.js).
 *
 *   node scripts/visual-regression.mjs                      compare all 151 species to tests/visual-baseline/
 *   node scripts/visual-regression.mjs --species a,b        only these species ids (or a count: --species 10)
 *   node scripts/visual-regression.mjs --update             re-render baselines (after an intended change)
 *   node scripts/visual-regression.mjs --port 4199          preview-server port (default 4183)
 *   node scripts/visual-regression.mjs --tolerance 0.02     max fraction of differing pixels (default 0.01)
 *
 * The Playwright webServer builds the app (`npm run build`) and serves it with `vite preview`;
 * the dev model viewer (/dev/copollamon/) is part of that build. Failed comparisons write
 * expected/actual/diff PNGs under test-results/. Commit updated baselines only after looking at
 * them.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const env = { ...process.env };
const pwArgs = ['playwright', 'test', 'tests/e2e/visual.spec.js'];

for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--update' || a === '-u') pwArgs.push('--update-snapshots');
  else if (a === '--species') env.VISUAL_SPECIES = argv[++i] || '';
  else if (a === '--port') env.PW_PORT = argv[++i];
  else if (a === '--tolerance') env.VISUAL_MAX_DIFF_RATIO = argv[++i];
  else if (a === '--help' || a === '-h') {
    console.log('usage: node scripts/visual-regression.mjs [--update] [--species ids|N] [--port N] [--tolerance R]');
    process.exit(0);
  } else pwArgs.push(a);
}
if (!env.PW_PORT) env.PW_PORT = '4183';

const res = spawnSync('npx', pwArgs, { cwd: root, env, stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(res.status ?? 1);
