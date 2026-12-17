import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV_ROUTES = [
  {
    pattern: /^\/dev\/models\/?$/,
    htmlPath: path.resolve(__dirname, 'src/dev/modelViewer.html'),
  },
  {
    pattern: /^\/dev\/atlas\/?$/,
    htmlPath: path.resolve(__dirname, 'src/dev/atlasViewer.html'),
  },
];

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

export default defineConfig({
  base: './',
  plugins: [devRoutesPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
});
