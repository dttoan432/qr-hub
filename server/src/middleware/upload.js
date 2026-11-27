import multer from 'multer';
import sharp from 'sharp';
import { AppError } from './errorHandler.js';

export function detectImageSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { format: 'png', ext: '.png', mime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { format: 'jpeg', ext: '.jpg', mime: 'image/jpeg' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { format: 'webp', ext: '.webp', mime: 'image/webp' };
  }

  return null;
}

export async function validateImageBuffer(buffer, { limitInputPixels = 40_000_000 } = {}) {
  const sig = detectImageSignature(buffer);
  if (!sig) {
    throw new AppError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Chỉ hỗ trợ ảnh PNG, JPG hoặc WebP (tối đa 10 MB).',
      { image: 'Unsupported or invalid image signature' }
    );
  }

  try {
    const meta = await sharp(buffer, { limitInputPixels }).metadata();
    if (!meta || meta.format !== sig.format || !meta.width || !meta.height) {
      throw new Error('Metadata format mismatch or empty dimensions');
    }
    return {
      buffer,
      ext: sig.ext,
      mime: sig.mime,
      format: sig.format,
      width: meta.width,
      height: meta.height,
    };
  } catch {
    throw new AppError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Tệp ảnh bị lỗi hoặc không đúng định dạng PNG, JPG, WebP.',
      { image: 'Corrupted or invalid image file' }
    );
  }
}

export function createUploadMiddleware(config, { required = false } = {}) {
  const uploader = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: config.maxUploadBytes,
      files: 1,
      fields: 12,
      fieldSize: 16 * 1024,
    },
  }).fields([
    { name: 'image', maxCount: 1 },
    { name: 'qrImage', maxCount: 1 },
  ]);

  return function uploadMiddleware(req, res, next) {
    if (!required && !req.is('multipart/form-data')) {
      req.validatedImage = null;
      return next();
    }

    uploader(req, res, async (err) => {
      if (err) return next(err);

      const file = req.files?.image?.[0] ?? req.files?.qrImage?.[0] ?? null;
      if (!file) {
        if (required) {
          return next(
            new AppError(400, 'VALIDATION_ERROR', 'Vui lòng tải lên ảnh mã QR.', {
              image: 'Required',
            })
          );
        }
        req.validatedImage = null;
        return next();
      }

      try {
        req.validatedImage = await validateImageBuffer(file.buffer, {
          limitInputPixels: config.maxInputPixels,
        });
        return next();
      } catch (validationErr) {
        return next(validationErr);
      }
    });
  };
}
