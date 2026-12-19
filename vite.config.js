import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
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
      const distDir = path.resolve(__dirname, 'dist');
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

export default defineConfig({
  base: './',
  plugins: [devRoutesPlugin(), copyDevViewerAssetsPlugin()],
  build: {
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
      },
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/').split('?')[0];
          if (normalized.includes('/node_modules/three/') || normalized.endsWith('/node_modules/three')) {
            return 'three-vendor';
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
            normalized.endsWith('/src/engine/vfx.js') ||
            normalized.endsWith('/src/battle/battlePacing.js')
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
