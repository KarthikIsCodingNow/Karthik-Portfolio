import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { logError } from '../logger.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'File exceeds maximum allowed size of 5 MB.' });
      return;
    }
    res.status(400).json({ error: 'Invalid file upload request.' });
    return;
  }

  logError('unhandled_route_error', err);

  if (res.headersSent) {
    return;
  }

  // Generic client-facing message: never leak stack traces, SQL errors, or internal paths
  res.status(500).json({ error: 'An unexpected error occurred.' });
}
