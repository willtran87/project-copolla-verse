import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV_ROUTES = [
  {
    pattern: /^\/dev\/models\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/models/index.html'),
  },
  {
    pattern: /^\/dev\/atlas\/?$/,
    htmlPath: path.resolve(__dirname, 'dev/atlas/index.html'),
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

const UNREFERENCED_DEV_SHEETS = new Set([
  'evidence_core.png',
  'evidence_early.png',
  'evidence_flagships.png',
  'evidence_icons.png',
]);

function copyDevViewerAssetsPlugin() {
  return {
    name: 'copy-dev-viewer-assets',
    apply: 'build',
    async closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const isNonTempPng = (name) => name.endsWith('.png') && !name.startsWith('_tmp_');
      await Promise.all([
        copyFilesMatching(
          path.resolve(__dirname, 'dev/models'),
          path.join(distDir, 'dev/models'),
          (name) =>
            (isNonTempPng(name) || name === 'manifest.json') &&
            name !== 'index.html' &&
            !UNREFERENCED_DEV_SHEETS.has(name)
        ),
        copyFilesMatching(
          path.resolve(__dirname, 'dev/models/refs'),
          path.join(distDir, 'dev/models/refs'),
          isNonTempPng
        ),
        copyFilesMatching(
          path.resolve(__dirname, 'models/previews'),
          path.join(distDir, 'models/previews'),
          isNonTempPng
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
]);

export default defineConfig({
  base: './',
  plugins: [devRoutesPlugin(), copyDevViewerAssetsPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        devModels: path.resolve(__dirname, 'dev/models/index.html'),
        devAtlas: path.resolve(__dirname, 'dev/atlas/index.html'),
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
          for (const overlayPath of UI_OVERLAY_PATHS) {
            if (normalized.endsWith(overlayPath)) {
              return 'ui-overlays';
            }
          }
          if (
            normalized.endsWith('/src/engine/saveSystem.js') ||
            normalized.endsWith('/src/engine/audio.js') ||
            normalized.endsWith('/src/engine/assetLoader.js') ||
            normalized.endsWith('/src/engine/mergeStaticMeshes.js')
          ) {
            return 'core-engine';
          }
          if (normalized.endsWith('/src/data/pokeredGen1Data.js')) {
            return 'pokered-gen1';
          }
          if (normalized.endsWith('/src/data/pokeredMusicData.js')) {
            return 'pokered-music';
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
          if (
            normalized.includes('/src/battle/') ||
            normalized.endsWith('/src/engine/vfx.js')
          ) {
            return 'battle-engine';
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
