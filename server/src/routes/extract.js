import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { createUploadMiddleware } from '../middleware/upload.js';

export function createExtractRouter({ extractor, config }) {
  const router = Router();
  const uploadRequired = createUploadMiddleware(config, { required: true });

  router.post(
    '/',
    uploadRequired,
    asyncHandler(async (req, res) => {
      const result = await extractor.extract(req.validatedImage.buffer);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(result);
    })
  );

  return router;
}
