/**
 * Portable zero-dependency static development server for RICHU UNIVERSE.
 * Supports clean /animations/:slug, /admin/*, MIME types, and custom 404.html.
 *
 * Usage: node scripts/serve.mjs
 * Optional: PORT=3000 node scripts/serve.mjs
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const port = Number(process.env.PORT) || 4173;
const host = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

const ADMIN_SUBROUTES = /^\/admin\/(dashboard|content|uploads|animations|websites|models|games|categories|comments|activity|homepage|featured|downloads|storage|settings|administrators|audit-logs|backup)(\/.*)?$/;

const server = http.createServer((req, res) => {
  let cleanUrl = '/';
  try {
    cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  let filePath = path.resolve(root, '.' + cleanUrl);
  if (filePath !== root && !filePath.startsWith(root + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (statErr, stats) => {
    if (!statErr && stats.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    } else if (statErr && ADMIN_SUBROUTES.test(cleanUrl)) {
      filePath = path.join(root, 'admin', 'dashboard', 'index.html');
    } else if (statErr && /^\/animations\/[^/]+\/?$/.test(cleanUrl) && !cleanUrl.endsWith('.html')) {
      filePath = path.join(root, 'animations', 'detail.html');
    }

    fs.readFile(filePath, (err, data) => {
      if (err) {
        fs.readFile(path.join(root, '404.html'), (err404, data404) => {
          res.writeHead(404, {
            'Content-Type': 'text/html; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
          });
          res.end(err404 ? '404 Not Found' : data404);
        });
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(data);
    });
  });
});

server.listen(port, host, () => {
  console.log(`RICHU UNIVERSE dev server running at http://${host}:${port}`);
});
