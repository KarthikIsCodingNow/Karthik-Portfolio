import { Request, Response, NextFunction } from 'express';
import { AppConfig } from '../config.js';

export function buildCorsMiddleware(config: AppConfig) {
  const allowedOrigins = new Set(config.corsOrigins);

  return function strictCors(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    const origin = req.headers.origin;
    res.setHeader('Vary', 'Origin');

    if (origin) {
      if (!allowedOrigins.has(origin)) {
        // Reject cross-origin requests from untrusted origins (never wildcard *)
        if (req.method === 'OPTIONS' || req.path.startsWith('/api/')) {
          res.status(403).json({ error: 'Origin not allowed' });
          return;
        }
      } else {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader(
          'Access-Control-Allow-Methods',
          'GET, POST, PATCH, PUT, DELETE, OPTIONS'
        );
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, X-CSRF-Token'
        );
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  };
}
