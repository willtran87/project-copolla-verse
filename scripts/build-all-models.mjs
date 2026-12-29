import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const BLENDER_BIN = process.env.BLENDER_BIN?.trim() || 'blender';

if (path.isAbsolute(BLENDER_BIN) && !fs.existsSync(BLENDER_BIN)) {
  console.error(
    `Blender executable not found at BLENDER_BIN=${BLENDER_BIN}. Set BLENDER_BIN to your Blender executable or add 'blender' to PATH.`
  );
  process.exit(1);
}

const versionCheck = spawnSync(BLENDER_BIN, ['--version'], { stdio: 'ignore' });
if (versionCheck.error || versionCheck.status !== 0) {
  console.error(
    `Blender executable could not be launched (${BLENDER_BIN}). Set BLENDER_BIN to your Blender executable path or ensure 'blender' is on PATH.`
  );
  process.exit(1);
}

const scripts = [
  path.join(ROOT, 'scripts', 'blender', 'build_creatures.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_creatures_ext.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_title_mons_a.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_title_mons_b.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_gen1_batch1.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_gen1_batch2.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_gen1_batch3.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_gen1_batch4.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_gen1_batch5.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_gen1_batch6.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_trainer.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_npcs.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_props.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_world_props.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_extra_world_props.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_interior_props.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_badges.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_items_balls_meds.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_items_stones_tms.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_items_key_gear.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_items_gen1_meds_vitamins.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_items_gen1_battle_key.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_items_gen1_tms_a.py'),
  path.join(ROOT, 'scripts', 'blender', 'build_items_gen1_tms_b.py'),
];

for (const scriptPath of scripts) {
  console.log(`\n=== Running ${path.relative(ROOT, scriptPath)} ===`);
  const res = spawnSync(
    BLENDER_BIN,
    ['--background', '--factory-startup', '--python-exit-code', '1', '--python', scriptPath],
    { cwd: ROOT, stdio: 'inherit' }
  );
  if (res.status !== 0) {
    console.error(`Blender exited with code ${res.status} on ${scriptPath}`);
    process.exit(res.status ?? 1);
  }
}

const qaRes = spawnSync('python', [path.join(ROOT, 'scripts', 'verify-glb-normals.py')], {
  cwd: ROOT,
  stdio: 'inherit',
});
if (qaRes.status !== 0) {
  console.error(`GLB outward-normal QA failed with code ${qaRes.status}`);
  process.exit(qaRes.status ?? 1);
}

const itemsDir = path.join(ROOT, 'public', 'models', 'items');
const itemGlbs = fs.existsSync(itemsDir)
  ? fs
      .readdirSync(itemsDir)
      .filter((name) => name.toLowerCase().endsWith('.glb'))
      .sort()
      .map((name) => path.join(itemsDir, name))
  : [];
const joeballGlb = path.join(ROOT, 'public', 'models', 'joeball.glb');
if (fs.existsSync(joeballGlb)) {
  itemGlbs.push(joeballGlb);
}
if (itemGlbs.length > 0) {
  const itemQaRes = spawnSync(
    'python',
    [path.join(ROOT, 'scripts', 'verify-glb-normals.py'), ...itemGlbs],
    {
      cwd: ROOT,
      stdio: 'inherit',
    }
  );
  if (itemQaRes.status !== 0) {
    console.error(`Item GLB outward-normal QA failed with code ${itemQaRes.status}`);
    process.exit(itemQaRes.status ?? 1);
  }
}

const faceQaRes = spawnSync('python', [path.join(ROOT, 'scripts', 'verify-glb-faces.py')], {
  cwd: ROOT,
  stdio: 'inherit',
});
if (faceQaRes.status !== 0) {
  console.error(`GLB face-clipping QA failed with code ${faceQaRes.status}`);
  process.exit(faceQaRes.status ?? 1);
}

const integrityQaRes = spawnSync('python', [path.join(ROOT, 'scripts', 'verify-glb-integrity.py')], {
  cwd: ROOT,
  stdio: 'inherit',
});
if (integrityQaRes.status !== 0) {
  console.error(`GLB connectivity & parity QA failed with code ${integrityQaRes.status}`);
  process.exit(integrityQaRes.status ?? 1);
}

console.log('\nAll Blender models built, exported, and passed outward-normal, face-clipping & integrity QA.');
