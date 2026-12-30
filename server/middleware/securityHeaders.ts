import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import { AppConfig } from '../config.js';

export function buildSecurityMiddleware(config: AppConfig) {
  const helmetMiddleware = helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'wasm-unsafe-eval'", 'blob:', 'https://va.vercel-scripts.com'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        mediaSrc: ["'self'", 'blob:'],
        workerSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'", 'data:', 'blob:', 'https://vitals.vercel-insights.com'],
        objectSrc: ["'none'"],
        frameSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        ...(config.isProd ? { upgradeInsecureRequests: [] } : {}),
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    frameguard: { action: 'deny' },
    hsts: config.isProd
      ? {
          maxAge: 31536000,
          includeSubDomains: true,
          preload: true,
        }
      : false,
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hidePoweredBy: true,
  });

  return function securityHeaders(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    // Enforce HTTPS in production when behind TLS proxy
    if (
      config.isProd &&
      req.headers['x-forwarded-proto'] === 'http' &&
      req.headers.host
    ) {
      res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
      return;
    }

    // Remove any server identification headers
    res.removeHeader('X-Powered-By');
    res.removeHeader('Server');

    // Explicit Permissions-Policy header
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=()'
    );

    // Ensure HSTS header is visibly present for security scanners when cookieSecure or prod
    if (config.isProd) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains; preload'
      );
    }

    helmetMiddleware(req, res, next);
  };
}
