# Production Deployment & Security Readiness Guide

## Quick Start

1. Copy `.env.example` to `.env` (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
2. Generate strong secrets for `SESSION_SECRET` and `CSRF_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Build client & server:
   ```bash
   npm ci && npm run build
   ```
4. Bootstrap the administrator password (minimum 12 characters, upper, lower, digit, symbol):
   ```bash
   npm run bootstrap:admin
   ```
5. Start the production server behind TLS (`nginx.conf` or platform TLS termination):
   ```bash
   npm start
   ```

## Security Controls Implemented

- **Transport (1–10)**: `nginx.conf` enforces HTTP → HTTPS 301 redirect and TLS 1.2/1.3; Express enforces HSTS, strict CSP (`script-src 'self'`, `style-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `x-powered-by` disabled, zero external CDNs/mixed content.
- **Auth (11–20)**: All `/api/*` data routes require authenticated session (`401` otherwise) and `role === 'admin'`; `HttpOnly`, `SameSite=Strict`, `Secure` cookies; `express-rate-limit` on auth & API endpoints; `scrypt` password hashing + 12-char complexity policy; `owner_id` scoped queries (no IDOR); signed double-submit + session-bound `X-CSRF-Token`; single-use hashed password reset flow; 5-attempt account lockout.
- **Code (21–34)**: Parameterized `node:sqlite` prepared statements; React JSX escaping + safe URL validation (`https:`/`http:` only); strict origin allowlist CORS; Zod schema validation; zero `eval()`; magic-byte + extension + MIME + 5 MB size + UUID filename validation for PDF/PNG/JPG/WEBP uploads stored outside web root; sandboxed media serving; redacted structured logging; generic client error responses; zero WebSockets or SSRF fetches.
- **Dependencies & Secrets (35–50)**: Pinned exact versions in `package.json`, `package-lock.json` committed, `npm` single package manager, pinned `node:24.16.0-alpine3.21` Docker image running as non-root `USER node`, CI workflow (`.github/workflows/security-ci.yml`), `.env.example` committed, `.env` gitignored, no hardcoded credentials.
