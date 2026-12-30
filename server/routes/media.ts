import express, { Response } from 'express';
import fs from 'node:fs';
import { DbClient } from '../db/client.js';
import { AppConfig } from '../config.js';
import {
  mimeFromSafeFilename,
  resolveSafeUploadPath,
} from '../utils/fileValidation.js';
import {
  downloadStoredObject,
  isNeonObjectStorageConfigured,
  StorageFolder,
} from '../utils/objectStorage.js';

export function buildMediaRouter(db: DbClient, config: AppConfig) {
  const router = express.Router();
  const memAssetCache = new Map<string, { buf: Buffer; mime: string }>();

  async function serveAsset(
    folder: StorageFolder,
    requested: string,
    expectedMime: string | null,
    res: Response
  ): Promise<void> {
    const safePath = resolveSafeUploadPath(config.uploadDir, requested);
    if (!safePath) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }

    const contentType = expectedMime || mimeFromSafeFilename(requested);
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');

    const cacheKey = `${folder}/${requested}`;
    const cached = memAssetCache.get(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.mime);
      res.send(cached.buf);
      return;
    }

    const cacheAndSend = (buf: Buffer) => {
      if (buf.length > 0 && buf.length <= 2 * 1024 * 1024) {
        if (memAssetCache.size > 48) {
          const oldest = memAssetCache.keys().next().value;
          if (oldest) memAssetCache.delete(oldest);
        }
        memAssetCache.set(cacheKey, { buf, mime: contentType });
      }
      res.send(buf);
    };

    // 1. Neon Object Storage when configured
    if (isNeonObjectStorageConfigured()) {
      try {
        const buf = await downloadStoredObject(folder, requested);
        if (buf) {
          cacheAndSend(buf);
          return;
        }
      } catch {
        // Fall through to DB / local fallback
      }
    }

    // 2. Unified database storage fallback (plus legacy certificate_files)
    const assetRow = await db.queryOne<{ data: Buffer | Uint8Array }>(
      'SELECT data FROM uploaded_assets WHERE file_name = ? LIMIT 1',
      [requested]
    );
    if (assetRow?.data && assetRow.data.length > 0) {
      cacheAndSend(Buffer.from(assetRow.data));
      return;
    }

    if (folder === 'certificates') {
      const legacyRow = await db.queryOne<{ data: Buffer | Uint8Array }>(
        'SELECT data FROM certificate_files WHERE file_name = ? LIMIT 1',
        [requested]
      );
      if (legacyRow?.data) {
        cacheAndSend(Buffer.from(legacyRow.data));
        return;
      }
    }

    // 3. Local disk fallback
    if (!config.isServerless && fs.existsSync(safePath)) {
      res.sendFile(safePath);
      return;
    }

    res.status(404).json({ error: 'File not found.' });
  }

  router.get('/certificates/:filename', async (req, res) => {
    const requested = req.params.filename;
    if (!resolveSafeUploadPath(config.uploadDir, requested)) {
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
    await serveAsset('certificates', requested, record.file_mime, res);
  });

  router.get('/logos/:filename', async (req, res) => {
    const requested = req.params.filename;
    if (!resolveSafeUploadPath(config.uploadDir, requested)) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }
    const record = await db.queryOne<{
      logo_name: string | null;
      logo_mime: string | null;
    }>('SELECT logo_name, logo_mime FROM certificates WHERE logo_name = ? LIMIT 1', [
      requested,
    ]);
    if (!record?.logo_name) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    await serveAsset('logos', requested, record.logo_mime, res);
  });

  router.get('/projects/:filename', async (req, res) => {
    const requested = req.params.filename;
    if (!resolveSafeUploadPath(config.uploadDir, requested)) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }
    const record = await db.queryOne<{
      image_name: string | null;
      image_mime: string | null;
    }>('SELECT image_name, image_mime FROM projects WHERE image_name = ? LIMIT 1', [
      requested,
    ]);
    if (!record?.image_name) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    await serveAsset('projects', requested, record.image_mime, res);
  });

  router.get('/site/:filename', async (req, res) => {
    const requested = req.params.filename;
    if (!resolveSafeUploadPath(config.uploadDir, requested)) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }
    const record = await db.queryOne<{
      file_name: string;
      file_mime: string;
    }>(
      "SELECT file_name, file_mime FROM uploaded_assets WHERE file_name = ? AND category = 'site' LIMIT 1",
      [requested]
    );
    if (!record) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    await serveAsset('site', requested, record.file_mime, res);
  });

  return router;
}
