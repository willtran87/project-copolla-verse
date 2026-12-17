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
          (name) => (isNonTempPng(name) || name === 'manifest.json') && name !== 'index.html'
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
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
