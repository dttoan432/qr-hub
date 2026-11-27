import { Router } from 'express';

export function createHealthRouter({ store, ocrService }) {
  const router = Router();
  const startedAt = Date.now();

  router.get('/', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      status: 'healthy',
      ocrReady: ocrService ? ocrService.isReady() : false,
      itemCount: store.count(),
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
    });
  });

  return router;
}
