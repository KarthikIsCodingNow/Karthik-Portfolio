import express from 'express';
import fs from 'node:fs';
import { DbClient } from '../db/client.js';
import { AppConfig } from '../config.js';
import {
  mimeFromSafeFilename,
  resolveSafeUploadPath,
} from '../utils/fileValidation.js';
import {
  certificateObjectKey,
  getNeonFilesClient,
} from '../utils/objectStorage.js';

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

    // 1. Neon Object Storage when configured
    const neonFiles = getNeonFilesClient();
    if (neonFiles) {
      try {
        const remoteFile = await neonFiles.download(
          certificateObjectKey(requested)
        );
        const buf = Buffer.from(await remoteFile.arrayBuffer());
        res.send(buf);
        return;
      } catch {
        // Fall through to DB / local storage fallback if file predates object storage
      }
    }

    // 2. Database storage fallback
    const fileRow = await db.queryOne<{ data: Buffer | Uint8Array }>(
      'SELECT data FROM certificate_files WHERE file_name = ? LIMIT 1',
      [requested]
    );

    if (fileRow?.data) {
      res.send(Buffer.from(fileRow.data));
      return;
    }

    // 3. Local disk fallback
    if (!config.isServerless && fs.existsSync(safePath)) {
      res.sendFile(safePath);
      return;
    }

    res.status(404).json({ error: 'File not found.' });
  });

  return router;
}
