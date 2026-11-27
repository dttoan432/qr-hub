import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { detectImageSignature } from '../middleware/upload.js';

const GENERATED_IMG_RE = /^qr-[0-9a-f]{12}\.(png|jpg|webp)$/;

function mimeFromExtension(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'application/octet-stream';
}

export function createImagesRouter({ store }) {
  const router = Router();

  router.get(
    '/:filename',
    asyncHandler(async (req, res) => {
      const filename = req.params.filename;
      if (
        !filename ||
        filename === '.' ||
        filename === '..' ||
        filename.includes('\0') ||
        filename.includes('/') ||
        filename.includes('\\') ||
        path.basename(filename) !== filename
      ) {
        throw new AppError(400, 'INVALID_FILENAME', 'Tên tệp ảnh không hợp lệ.');
      }

      const realImagesDir = await fs.realpath(store.imagesDir);
      const candidate = path.resolve(realImagesDir, filename);
      if (!candidate.startsWith(`${realImagesDir}${path.sep}`)) {
        throw new AppError(400, 'INVALID_FILENAME', 'Đường dẫn ảnh không hợp lệ.');
      }

      let realFile;
      try {
        realFile = await fs.realpath(candidate);
      } catch (err) {
        if (err.code === 'ENOENT') {
          throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy ảnh QR.');
        }
        throw err;
      }

      if (!realFile.startsWith(`${realImagesDir}${path.sep}`)) {
        throw new AppError(400, 'INVALID_FILENAME', 'Đường dẫn ảnh không hợp lệ.');
      }

      const stat = await fs.stat(realFile);
      if (!stat.isFile()) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy ảnh QR.');
      }

      const buffer = await fs.readFile(realFile);
      const sig = detectImageSignature(buffer);
      const mime = sig?.mime ?? mimeFromExtension(filename);

      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Cache-Control',
        GENERATED_IMG_RE.test(filename) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
      );
      res.status(200).end(buffer);
    })
  );

  return router;
}
