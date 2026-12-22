import crypto from 'node:crypto';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// COPOLLA_OUT_DIR lets a Playwright run (or CI job) build + preview into its own folder so it
// can't race another `vite build` emptying dist/ mid-test. `vite preview` reads the same value.
const OUT_DIR = process.env.COPOLLA_OUT_DIR || 'dist';
const DEV_ROUTES = [
  {
    pattern: /^\/dev\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/index.html'),
  },
  {
    pattern: /^\/dev\/copollamon\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/copollamon/index.html'),
  },
  {
    pattern: /^\/dev\/models\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/models/index.html'),
  },
  {
    pattern: /^\/dev\/npcs\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/npcs/index.html'),
  },
  {
    pattern: /^\/dev\/items\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/items/index.html'),
  },
  {
    pattern: /^\/dev\/props\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/props/index.html'),
  },
  {
    pattern: /^\/dev\/badges\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/badges/index.html'),
  },
  {
    pattern: /^\/dev\/vfx\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/vfx/index.html'),
  },
  {
    pattern: /^\/dev\/audio\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/audio/index.html'),
  },
  {
    pattern: /^\/dev\/atlas\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/atlas/index.html'),
  },
  {
    pattern: /^\/dev\/interior\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/interior/index.html'),
  },
  {
    pattern: /^\/dev\/world\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/world/index.html'),
  },
  {
    pattern: /^\/dev\/animations\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/animations/index.html'),
  },
];

async function copyFilesMatching(srcDir, dstDir, filterFn) {
  await fs.mkdir(dstDir, { recursive: true });
  const entries = await fs.readdir(srcDir, { withFileTypes: true });
  await Promise.all(
    entries
      .filter((entry) => entry.isFile() && filterFn(entry.name))
      .map((entry) => fs.copyFile(path.join(srcDir, entry.name), path.join(dstDir, entry.name)))
  );
}

function devRoutesPlugin() {
  return {
    name: 'dev-routes',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          return next();
        }
        const urlObj = new URL(req.url || '/', 'http://localhost');
        const route = DEV_ROUTES.find((entry) => entry.pattern.test(urlObj.pathname));
        if (!route) {
          return next();
        }
        try {
          const rawHtml = await fs.readFile(route.htmlPath, 'utf-8');
          const transformed = await server.transformIndexHtml(req.url, rawHtml);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(transformed);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

async function hashTree(dir, hash, rel = '') {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      await hashTree(full, hash, relPath);
    } else if (entry.isFile()) {
      hash.update(relPath);
      hash.update(await fs.readFile(full));
    }
  }
}

/**
 * Service worker build step (see public/sw.js):
 *  - SW version  = hash of every emitted file name (content-hashed) + models hash
 *  - models hash = hash of public/models + public/draco contents (models cache survives deploys
 *                  that don't touch models)
 *  - precache    = index.html + every JS/CSS/asset reachable from the `main` entry, static AND
 *                  dynamic imports, so an open tab keeps working (and offline play works) after a
 *                  redeploy removes old chunks from the server. Dev-viewer pages are excluded.
 */
function serviceWorkerPlugin() {
  let outDir = path.resolve(__dirname, 'dist');
  let publicDir = path.resolve(__dirname, 'public');
  let precache = [];
  let bundleNames = [];
  return {
    name: 'copolla-sw',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      if (config.publicDir) publicDir = config.publicDir;
    },
    generateBundle(_options, bundle) {
      bundleNames = Object.keys(bundle).sort();
      const entry = Object.values(bundle).find((c) => c.type === 'chunk' && c.isEntry && c.name === 'main');
      if (!entry) {
        precache = [];
        return;
      }
      const files = new Set();
      const visit = (fileName) => {
        if (files.has(fileName)) return;
        const chunk = bundle[fileName];
        if (!chunk) return;
        files.add(fileName);
        if (chunk.type !== 'chunk') return;
        for (const css of chunk.viteMetadata?.importedCss || []) files.add(css);
        for (const asset of chunk.viteMetadata?.importedAssets || []) files.add(asset);
        for (const dep of chunk.imports) visit(dep);
        for (const dep of chunk.dynamicImports) visit(dep);
      };
      visit(entry.fileName);
      precache = ['./', ...[...files].sort().map((f) => `./${f}`)];
    },
    async closeBundle() {
      const swPath = path.join(outDir, 'sw.js');
      let src;
      try {
        src = await fs.readFile(swPath, 'utf-8');
      } catch {
        return; // public/sw.js absent (or copyPublicDir disabled)
      }
      const modelsHash = crypto.createHash('sha256');
      await hashTree(path.join(publicDir, 'models'), modelsHash, 'models');
      await hashTree(path.join(publicDir, 'draco'), modelsHash, 'draco');
      const modelsVersion = modelsHash.digest('hex').slice(0, 12);
      // Small unhashed shell files (PWA manifest + icons) so the installed app works offline.
      const shellFiles = [];
      for (const rel of ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon.svg']) {
        try {
          await fs.access(path.join(outDir, rel));
          shellFiles.push(`./${rel}`);
        } catch {
          /* optional */
        }
      }
      const precacheList = [...precache, ...shellFiles];
      const version = crypto
        .createHash('sha256')
        .update(bundleNames.join('\n'))
        .update(modelsVersion)
        .digest('hex')
        .slice(0, 12);
      const out = src
        .replace("'__COPOLLA_SW_VERSION__'", JSON.stringify(version))
        .replace("'__COPOLLA_MODELS_VERSION__'", JSON.stringify(modelsVersion))
        .replace('/*__COPOLLA_PRECACHE__*/ []', JSON.stringify(precacheList));
      if (out.includes('__COPOLLA_')) {
        throw new Error('copolla-sw: failed to inject build values into sw.js');
      }
      await fs.writeFile(swPath, out);
    },
  };
}

const ALLOWED_DEV_MODEL_FILES = new Set([
  'manifest.json',
  'scale_lineup.webp',
  'evidence_core_starters.webp',
  'evidence_flagship_evos.webp',
  'evidence_title_icons.webp',
  'evidence_early_dex.webp',
  'evidence_late_dex.webp',
  'atlas_001_030.webp',
  'atlas_031_060.webp',
  'atlas_061_090.webp',
  'atlas_091_120.webp',
  'atlas_121_151.webp',
  'comparison_showcase_1.webp',
  'comparison_showcase_2.webp',
  'comparison_showcase_3.webp',
  'ref_sheet_001_051.webp',
  'ref_sheet_052_102.webp',
  'ref_sheet_103_151.webp',
  'ref_overhaul_targets.webp',
]);

function copyDevViewerAssetsPlugin() {
  return {
    name: 'copy-dev-viewer-assets',
    apply: 'build',
    async closeBundle() {
      const distDir = path.resolve(__dirname, OUT_DIR);
      const isNonTempViewerImg = (name) => name.endsWith('.webp') && !name.startsWith('_tmp_');
      await Promise.all([
        copyFilesMatching(
          path.resolve(__dirname, 'dev/models'),
          path.join(distDir, 'dev/models'),
          (name) => ALLOWED_DEV_MODEL_FILES.has(name)
        ),
        copyFilesMatching(
          path.resolve(__dirname, 'dev/models/refs'),
          path.join(distDir, 'dev/models/refs'),
          isNonTempViewerImg
        ),
        copyFilesMatching(
          path.resolve(__dirname, 'dev/models/previews'),
          path.join(distDir, 'dev/models/previews'),
          isNonTempViewerImg
        ),
      ]);
    },
  };
}

const UI_OVERLAY_PATHS = new Set([
  '/src/ui/pcBoxUI.js',
  '/src/ui/bagUI.js',
  '/src/ui/shopUI.js',
  '/src/ui/slotsUI.js',
  '/src/ui/daycareUI.js',
  '/src/ui/diplomaUI.js',
  '/src/ui/hallOfFameUI.js',
  '/src/ui/evolutionUI.js',
  '/src/ui/townMapUI.js',
  '/src/ui/summaryUI.js',
  '/src/ui/optionsUI.js',
  '/src/ui/catchModalUI.js',
  '/src/ui/moveLearnUI.js',
  '/src/ui/storyModals.js',
  '/src/ui/nameRaterUI.js',
  '/src/ui/safariZoneUI.js',
  '/src/ui/prizeCornerUI.js',
  '/src/ui/profIntro.js',
  '/src/ui/starterSelect.js',
]);

const POKERED_INTERIOR_DATA_PATHS = [
  'pokeredDungeonData','pokeredInteriorData','pokeredParityData','pokeredAllTrainers','propsCatalog',
].map((n) => '/src/data/' + n + '.js');

const INTERIORS_BUILDER_PATHS = [
  'dungeonBuilder','dungeonStyles','dungeonBiomeProps','pokeredInteriorBuilder','pokeredParityBuilder','interiorStyles','interiorHeroProps','wallDetailBuilder','wallTextures',
].map((n) => '/src/world/' + n + '.js');

const INTERIORS_ENGINE_PATHS = [
  'interiors','interiorCutscenes',
].map((n) => '/src/world/' + n + '.js');

// Big source files were split into a sibling folder of the same name (e.g. src/engine/audio.js +
// src/engine/audio/*.js). Route every module in such a folder exactly like its parent file:
// if the two land in different chunks, the parent's prototype install can run before the
// folder's code initializes (production TDZ crash at load).
const SPLIT_FOLDER_RE = /^(.*\/src\/(?:engine|world|battle|ui)\/[A-Za-z0-9_]+)\/.+\.js$/;
const splitParentCache = new Map();
function chunkPathFor(normalized) {
  const m = SPLIT_FOLDER_RE.exec(normalized);
  if (!m) return normalized;
  const parent = m[1] + '.js';
  if (!splitParentCache.has(parent)) splitParentCache.set(parent, existsSync(parent));
  return splitParentCache.get(parent) ? parent : normalized;
}

export default defineConfig({
  base: './',
  plugins: [devRoutesPlugin(), copyDevViewerAssetsPlugin(), serviceWorkerPlugin()],
  build: {
    outDir: OUT_DIR,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        devIndex: path.resolve(__dirname, 'dev/index.html'),
        devCopollamon: path.resolve(__dirname, 'dev/copollamon/index.html'),
        devModels: path.resolve(__dirname, 'dev/models/index.html'),
        devNpcs: path.resolve(__dirname, 'dev/npcs/index.html'),
        devItems: path.resolve(__dirname, 'dev/items/index.html'),
        devProps: path.resolve(__dirname, 'dev/props/index.html'),
        devBadges: path.resolve(__dirname, 'dev/badges/index.html'),
        devVfx: path.resolve(__dirname, 'dev/vfx/index.html'),
        devAudio: path.resolve(__dirname, 'dev/audio/index.html'),
        devAtlas: path.resolve(__dirname, 'dev/atlas/index.html'),
        devInterior: path.resolve(__dirname, 'dev/interior/index.html'),
        devWorld: path.resolve(__dirname, 'dev/world/index.html'),
        devAnimations: path.resolve(__dirname, 'dev/animations/index.html'),
      },
      output: {
        manualChunks(id) {
          const normalized = chunkPathFor(id.replace(/\\/g, '/').split('?')[0]);
          // three.js addons: OrbitControls is only used by the /dev/ viewers, so keep it out of
          // the vendor chunk the game preloads. GLTF/DRACO loaders + SkeletonUtils get their own
          // chunk, which assetLoader.js imports dynamically (kept out of the boot modulepreload set).
          if (normalized.includes('/node_modules/three/examples/jsm/controls/')) {
            return 'three-dev-addons';
          }
          if (
            normalized.includes('/node_modules/three/examples/jsm/loaders/') ||
            normalized.endsWith('/node_modules/three/examples/jsm/utils/SkeletonUtils.js')
          ) {
            return 'three-loaders';
          }
          if (normalized.includes('/node_modules/three/') || normalized.endsWith('/node_modules/three')) {
            return 'three-vendor';
          }
          if (
            normalized.endsWith('/src/game/testApi.js') ||
            normalized.endsWith('/src/game/testHooks.js')
          ) {
            return 'test-harness';
          }
          if (normalized.includes('/src/game/')) {
            return 'game-core';
          }
          if (normalized.endsWith('/src/flows/saveFlow.js')) {
            return 'game-core';
          }
          if (normalized.includes('/src/flows/')) {
            return 'gameplay-flows';
          }
          if (normalized.endsWith('/src/ui/joedexUI.js')) {
            return 'joedex-overlay';
          }
          if (normalized.endsWith('/src/ui/battleUI.js')) {
            return 'battle-engine';
          }
          for (const overlayPath of UI_OVERLAY_PATHS) {
            if (normalized.endsWith(overlayPath)) {
              return 'ui-overlays';
            }
          }
          if (
            normalized.includes('vite/preload-helper') ||
            normalized.endsWith('/src/engine/saveSystem.js') ||
            normalized.endsWith('/src/engine/audio.js') ||
            normalized.endsWith('/src/engine/assetLoader.js') ||
            normalized.endsWith('/src/engine/mergeStaticMeshes.js') ||
            normalized.endsWith('/src/engine/gpuWarmup.js') ||
            normalized.endsWith('/src/engine/vfx.js') ||
            normalized.endsWith('/src/battle/battlePacing.js') ||
            // Shared by world, interiors, battle and UI chunks; left unassigned it lands in
            // one of them and creates a circular chunk (production TDZ crash at load).
            normalized.endsWith('/src/engine/input.js') ||
            normalized.endsWith('/src/engine/testMode.js') ||
            normalized.endsWith('/src/engine/accessibility.js') ||
            normalized.endsWith('/src/ui/kbCursor.js')
          ) {
            return 'core-engine';
          }
          if (normalized.endsWith('/src/data/pokeredGen1Data.js')) {
            return 'pokered-gen1';
          }
          if (
            normalized.endsWith('/src/data/pokeredMusicData.js') ||
            normalized.endsWith('/src/data/pokeredCryData.js')
          ) {
            return 'pokered-music';
          }
          if (POKERED_INTERIOR_DATA_PATHS.some((p) => normalized.endsWith(p))) {
            return 'pokered-interior-data';
          }
          if (
            normalized.endsWith('/src/data/pokeredWorldGrid.js') ||
            normalized.endsWith('/src/data/kantoMapData.js') ||
            normalized.endsWith('/src/data/kantoEncounters.js')
          ) {
            return 'pokered-kanto-map';
          }
          if (normalized.includes('/src/data/')) {
            return 'pokered-world-data';
          }
          if (
            normalized.endsWith('/src/battle/vfxPhysical.js') ||
            normalized.endsWith('/src/battle/vfxElemental.js')
          ) {
            return 'battle-vfx-data';
          }
          if (normalized.includes('/src/battle/')) {
            return 'battle-engine';
          }
          if (INTERIORS_BUILDER_PATHS.some((p) => normalized.endsWith(p))) {
            return 'interiors-builders';
          }
          if (INTERIORS_ENGINE_PATHS.some((p) => normalized.endsWith(p))) {
            return 'interiors-engine';
          }
          // Method modules split out of interiors.js must share its chunk; otherwise the
          // prototype install at the bottom of interiors.js runs before they initialize.
          if (normalized.includes('/src/world/interiors/')) {
            return 'interiors-engine';
          }
          if (normalized.includes('/src/world/')) {
            return 'world-engine';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
