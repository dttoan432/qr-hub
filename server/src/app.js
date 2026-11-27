import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { errorHandler } from './middleware/errorHandler.js';
import { createExtractRouter } from './routes/extract.js';
import { createHealthRouter } from './routes/health.js';
import { createImagesRouter } from './routes/images.js';
import { createQrsRouter } from './routes/qrs.js';

export function createApp({ config, store, extractor, ocrService }) {
  const app = express();

  app.disable('x-powered-by');

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  // API & Image routes
  app.use('/api/health', createHealthRouter({ store, ocrService }));
  app.use('/api/qrs', createQrsRouter({ store, config }));
  app.use('/api/extract-qr', createExtractRouter({ extractor, config }));
  app.use('/images', createImagesRouter({ store }));

  // Explicit JSON 404 for unmatched /api/* and /images/* routes
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Không tìm thấy API.', code: 'NOT_FOUND' });
  });
  app.all('/images/*', (_req, res) => {
    res.status(404).json({ error: 'Không tìm thấy ảnh QR.', code: 'NOT_FOUND' });
  });

  // Production built frontend static serving + SPA fallback
  const indexHtmlPath = path.join(config.frontendDistDir, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    const assetsDir = path.join(config.frontendDistDir, 'assets');
    if (fs.existsSync(assetsDir)) {
      app.use(
        '/assets',
        express.static(assetsDir, {
          immutable: true,
          maxAge: '1y',
          fallthrough: false,
        })
      );
    }

    app.use(
      express.static(config.frontendDistDir, {
        index: false,
        maxAge: '1h',
      })
    );

    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(200).json({
        ok: true,
        service: 'qr-hub-api',
        note: 'Frontend bundle not built yet. Run Vite dev server or build frontend/dist.',
      });
    });
  }

  app.use(errorHandler);
  return app;
}
