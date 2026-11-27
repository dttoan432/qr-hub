import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');

export function loadConfig(overrides = {}) {
  const port = Number.parseInt(String(overrides.port ?? process.env.PORT ?? '8080'), 10);
  const maxUploadBytes = Number.parseInt(
    String(overrides.maxUploadBytes ?? process.env.MAX_UPLOAD_BYTES ?? String(10 * 1024 * 1024)),
    10
  );

  return Object.freeze({
    env: overrides.env ?? process.env.NODE_ENV ?? 'development',
    host: overrides.host ?? process.env.HOST ?? '127.0.0.1',
    port: Number.isNaN(port) ? 8080 : port,
    dataDir: path.resolve(overrides.dataDir ?? process.env.DATA_DIR ?? path.join(REPO_ROOT, '.local-data')),
    seedDir: path.resolve(overrides.seedDir ?? process.env.SEED_DIR ?? REPO_ROOT),
    frontendDistDir: path.resolve(
      overrides.frontendDistDir ?? process.env.FRONTEND_DIST_DIR ?? path.join(REPO_ROOT, 'frontend', 'dist')
    ),
    tessdataDir: overrides.tessdataDir !== undefined
      ? (overrides.tessdataDir ? path.resolve(overrides.tessdataDir) : null)
      : (process.env.TESSDATA_DIR ? path.resolve(process.env.TESSDATA_DIR) : null),
    maxUploadBytes: Number.isNaN(maxUploadBytes) ? 10 * 1024 * 1024 : maxUploadBytes,
    maxInputPixels: 40_000_000,
  });
}
