import express from 'express';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { AppConfig } from '../config.js';
import {
  mimeFromSafeFilename,
  resolveSafeUploadPath,
} from '../utils/fileValidation.js';

export function buildMediaRouter(db: DatabaseSync, config: AppConfig) {
  const router = express.Router();

  router.get('/certificates/:filename', (req, res) => {
    const requested = req.params.filename;
    const safePath = resolveSafeUploadPath(config.uploadDir, requested);
    if (!safePath) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }

    const record = db
      .prepare(
        'SELECT file_name, file_mime FROM certificates WHERE file_name = ? LIMIT 1'
      )
      .get(requested) as { file_name: string; file_mime: string } | undefined;

    if (!record || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const contentType = record.file_mime || mimeFromSafeFilename(requested);
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; sandbox"
    );
    res.setHeader(
      'Content-Disposition',
      contentType === 'application/pdf' ? 'inline' : 'inline'
    );
    res.setHeader('Cache-Control', 'public, max-age=3600');

    res.sendFile(safePath);
  });

  return router;
}
