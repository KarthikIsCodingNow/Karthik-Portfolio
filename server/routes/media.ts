import express from 'express';
import fs from 'node:fs';
import { DbClient } from '../db/client.js';
import { AppConfig } from '../config.js';
import {
  mimeFromSafeFilename,
  resolveSafeUploadPath,
} from '../utils/fileValidation.js';

export function buildMediaRouter(db: DbClient, config: AppConfig) {
  const router = express.Router();

  router.get('/certificates/:filename', async (req, res) => {
    const requested = req.params.filename;
    const safePath = resolveSafeUploadPath(config.uploadDir, requested);
    if (!safePath) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }

    const record = await db.queryOne<{ file_name: string; file_mime: string }>(
      'SELECT file_name, file_mime FROM certificates WHERE file_name = ? LIMIT 1',
      [requested]
    );

    if (!record) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const contentType = record.file_mime || mimeFromSafeFilename(requested);
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'public, max-age=3600');

    // Primary source: persistent database storage (works on Vercel serverless & local)
    const fileRow = await db.queryOne<{ data: Buffer | Uint8Array }>(
      'SELECT data FROM certificate_files WHERE file_name = ? LIMIT 1',
      [requested]
    );

    if (fileRow?.data) {
      res.send(Buffer.from(fileRow.data));
      return;
    }

    // Fallback for legacy local disk uploads
    if (!config.isServerless && fs.existsSync(safePath)) {
      res.sendFile(safePath);
      return;
    }

    res.status(404).json({ error: 'File not found.' });
  });

  return router;
}
