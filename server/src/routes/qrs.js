import { Router } from 'express';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { createUploadMiddleware } from '../middleware/upload.js';

const VALID_TYPES = new Set(['personal', 'group']);

function cleanField(value) {
  if (value === undefined || value === null) return '';
  return String(value).replace(/[\x00-\x1F\x7F]+/g, ' ').trim();
}

function validateQrPayload(body, { fallbackType = 'personal' } = {}) {
  const errors = {};
  const owner = cleanField(body?.owner);
  const bank = cleanField(body?.bank);
  const accountNumber = cleanField(body?.accountNumber);
  const rawType = cleanField(body?.type);
  const type = rawType || fallbackType;

  if (!owner) {
    errors.owner = 'Vui lòng nhập tên chủ tài khoản.';
  } else if (owner.length > 120) {
    errors.owner = 'Tên chủ tài khoản tối đa 120 ký tự.';
  }

  if (!bank) {
    errors.bank = 'Vui lòng chọn hoặc nhập ngân hàng.';
  } else if (bank.length > 80) {
    errors.bank = 'Tên ngân hàng tối đa 80 ký tự.';
  }

  if (!accountNumber) {
    errors.accountNumber = 'Vui lòng nhập số tài khoản.';
  } else if (accountNumber.length > 64) {
    errors.accountNumber = 'Số tài khoản tối đa 64 ký tự.';
  }

  if (!VALID_TYPES.has(type)) {
    errors.type = 'Loại mã QR phải là "personal" hoặc "group".';
  }

  if (Object.keys(errors).length > 0) {
    const firstMsg = Object.values(errors)[0];
    throw new AppError(400, 'VALIDATION_ERROR', firstMsg, errors);
  }

  return { owner, bank, accountNumber, type };
}

export function createQrsRouter({ store, config }) {
  const router = Router();
  const uploadRequired = createUploadMiddleware(config, { required: true });
  const uploadOptional = createUploadMiddleware(config, { required: false });

  router.get('/', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(store.list());
  });

  router.post(
    '/',
    uploadRequired,
    asyncHandler(async (req, res) => {
      const fields = validateQrPayload(req.body, { fallbackType: 'personal' });
      const created = await store.create({
        ...fields,
        imageBuffer: req.validatedImage.buffer,
        imageExt: req.validatedImage.ext,
      });
      res.status(201).json(created);
    })
  );

  router.put(
    '/:id',
    uploadOptional,
    asyncHandler(async (req, res) => {
      const id = cleanField(req.params.id);
      const existing = store.getById(id);
      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy mã QR cần cập nhật.');
      }

      const fields = validateQrPayload(req.body, { fallbackType: existing.type });
      const updated = await store.update(id, {
        ...fields,
        imageBuffer: req.validatedImage?.buffer ?? null,
        imageExt: req.validatedImage?.ext ?? null,
      });
      if (!updated) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy mã QR cần cập nhật.');
      }
      res.status(200).json(updated);
    })
  );

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      const id = cleanField(req.params.id);
      const removed = await store.remove(id);
      if (!removed) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy mã QR cần xóa.');
      }
      res.status(200).json({ ok: true, id: removed.id });
    })
  );

  return router;
}
