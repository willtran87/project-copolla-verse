import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const BLENDER_BIN = process.env.BLENDER_BIN || 'C:\\Program Files\\Blender Foundation\\Blender 5.1\\blender.exe';

if (!fs.existsSync(BLENDER_BIN)) {
  console.error(`Blender executable not found at: ${BLENDER_BIN}`);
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

console.log('\nAll Blender models built, exported, and passed outward-normal QA.');
