# Production Deployment & Security Readiness Guide

## Recommended Production Route: Vercel + Neon / Supabase PostgreSQL

This repository runs locally on SQLite (`./storage/portfolio.db`) and automatically switches to **PostgreSQL** (including persistent `BYTEA` storage for uploaded certificate PDFs/images) whenever `DATABASE_URL` is configured—making it natively deployable on **Vercel** with zero ephemeral disk data loss.

### Deploy to Vercel (Step-by-Step)
1. In Vercel, import `KarthikIsCodingNow/Karthik-Portfolio`.
2. Provision a free **Neon** or **Supabase** PostgreSQL database (via Vercel Marketplace Integrations or externally) so `DATABASE_URL` is set.
3. Add the following Environment Variables in **Vercel → Project Settings → Environment Variables**:
   - `NODE_ENV=production`
   - `SESSION_SECRET` — 64-char random hex (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `CSRF_SECRET` — 64-char random hex (different from `SESSION_SECRET`)
   - `ADMIN_EMAIL=karthikeyaganugula07@gmail.com`
   - `ADMIN_INITIAL_PASSWORD` — strong 12+ character password (upper, lower, digit, symbol). *Remove or rotate after initial bootstrap if desired.*
   - `CORS_ORIGIN=https://your-custom-domain.com` *(optional; `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL` are also allowed automatically)*
4. Deploy. `vercel.json` builds `dist/`, wires `/api/*`, `/data/*`, and `/media/*` to `api/index.ts`, and enforces strict CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, and `Permissions-Policy` at the edge.

---

## Alternative: Docker / VPS Self-Hosting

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

- **Transport (1–10)**: Vercel Edge / `nginx.conf` enforce HTTPS, TLS 1.2/1.3, HSTS, strict CSP (`script-src 'self'`, `style-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `x-powered-by` disabled, zero external CDNs/mixed content.
- **Auth (11–20)**: All `/api/*` data routes require authenticated session (`401` otherwise), `role === 'admin'`, and RBAC permissions; TOTP MFA (RFC 6238); `HttpOnly`, `SameSite=Strict`, `Secure` cookies; rate limiting; `scrypt` password hashing + 12-char complexity policy; `owner_id` scoped queries (no IDOR); signed double-submit + session-bound `X-CSRF-Token`; single-use hashed password reset flow; 5-attempt account lockout.
- **Code & Supply Chain (21–50)**: Parameterized `node:sqlite` / `pg` queries; React JSX escaping + safe URL validation (`https:`/`http:` only); strict origin allowlist CORS; Zod schema validation; zero `eval()`; magic-byte + extension + MIME + 4 MB size + UUID filename validation for PDF/PNG/JPG/WEBP uploads stored persistently in DB (`certificate_files`) and sandbox-served via `/media/certificates/:filename`; tamper-evident SHA-256 hash-chained `audit_logs`; CycloneDX 1.5 SBOM (`npm run sbom`); SAST + secret scan (`npm run security:check`); pinned versions and `node:24.16.0-alpine3.21` non-root `Dockerfile`.
