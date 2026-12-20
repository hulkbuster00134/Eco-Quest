import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, 'dist');
const indexPath = path.join(distDir, 'index.html');
const port = Number(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');

// Serve compiled static assets from dist/ before any SPA fallback.
app.use(
  express.static(distDir, {
    index: false,
    fallthrough: true,
    setHeaders: (res, filePath) => {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }),
);

// Never return index.html for missing JS, CSS, assets, or files with extensions.
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(404).end();
    return;
  }
  const hasFileExtension = path.extname(req.path) !== '';
  if (req.path.startsWith('/assets/') || hasFileExtension) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  next();
});

// SPA fallback for client routes.
app.get('*', (_req, res) => {
  if (!fs.existsSync(indexPath)) {
    res.status(500).type('text/plain').send('Production build missing. Run npm run build first.');
    return;
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(indexPath);
});

app.listen(port, '0.0.0.0', () => {
  console.log(`ECO QUEST production server listening on http://0.0.0.0:${port}`);
});
