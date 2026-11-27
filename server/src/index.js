import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { OcrService } from './services/ocrService.js';
import { warmQrDecoder } from './services/qrDecoder.js';
import { QrExtractor } from './services/qrExtractor.js';
import { QrStore } from './services/qrStore.js';

export async function startServer(overrides = {}) {
  const config = loadConfig(overrides);
  const store = new QrStore({ dataDir: config.dataDir, seedDir: config.seedDir });
  const ocrService = new OcrService({ tessdataDir: config.tessdataDir });
  const extractor = new QrExtractor({
    ocrService,
    limitInputPixels: config.maxInputPixels,
  });

  try {
    await store.init();
    await Promise.all([warmQrDecoder(), ocrService.init()]);
  } catch (err) {
    await ocrService.terminate();
    throw err;
  }

  const app = createApp({ config, store, extractor, ocrService });
  const server = http.createServer(app);

  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(config.port, config.host, () => {
        server.removeListener('error', reject);
        resolve();
      });
    });
  } catch (err) {
    await ocrService.terminate();
    throw err;
  }

  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : config.port;
  const url = `http://${config.host}:${actualPort}`;

  let shuttingDown = false;
  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    await new Promise((resolve) => server.close(() => resolve()));
    await ocrService.terminate();
  }

  return { config, store, ocrService, extractor, app, server, port: actualPort, url, shutdown };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  startServer()
    .then((instance) => {
      console.log(
        `[qr-hub] Server listening at ${instance.url} (${instance.store.count()} QRs in ${instance.config.dataDir})`
      );

      const handleSignal = (signal) => {
        console.log(`[qr-hub] Received ${signal}, shutting down gracefully...`);
        const forceTimer = setTimeout(() => process.exit(1), 8000);
        forceTimer.unref();
        instance
          .shutdown()
          .then(() => process.exit(0))
          .catch((err) => {
            console.error('[qr-hub] Shutdown error:', err);
            process.exit(1);
          });
      };

      process.once('SIGINT', () => handleSignal('SIGINT'));
      process.once('SIGTERM', () => handleSignal('SIGTERM'));
    })
    .catch((err) => {
      console.error('[qr-hub] Fatal startup error:', err);
      process.exit(1);
    });
}
