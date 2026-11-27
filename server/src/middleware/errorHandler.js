import multer from 'multer';

export class AppError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err, _req, res, _next) {
  if (res.headersSent) return;

  if (err instanceof AppError) {
    const body = { error: err.message, code: err.code };
    if (err.details) body.details = err.details;
    return res.status(err.status).json(body);
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: 'Ảnh tải lên vượt quá giới hạn 10 MB.',
        code: 'FILE_TOO_LARGE',
      });
    }
    return res.status(400).json({
      error: 'Dữ liệu tệp tải lên không hợp lệ.',
      code: 'VALIDATION_ERROR',
      details: { image: err.code },
    });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Dữ liệu yêu cầu vượt quá giới hạn cho phép.',
      code: 'PAYLOAD_TOO_LARGE',
    });
  }

  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({
      error: 'Dữ liệu JSON không hợp lệ.',
      code: 'INVALID_JSON',
    });
  }

  console.error('[qr-hub-server] Unhandled error:', err);
  return res.status(500).json({
    error: 'Lỗi máy chủ nội bộ. Vui lòng thử lại.',
    code: 'INTERNAL_ERROR',
  });
}
