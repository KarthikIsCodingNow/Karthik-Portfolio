# Karthik-Portfolio

Personal portfolio web application and content management system for Karthikeya Ganugula. Rather than maintaining static JSON or separate deployments for each redesign, it runs two switchable public interfaces—**V1** (an editorial single-page layout) and **V2** (an interactive 3D intro, physics-driven stage, and rotary dial showcase)—over one shared Express API, Neon PostgreSQL database, and S3-compatible object storage.

Live site: https://karthikeyag.vercel.app

## Highlights & Key Features

- **Dual Switchable Frontends (V1 & V2)**: Switch the live public site version from either admin studio (`PATCH /api/admin/version`) or preview either interface directly via `?preview=v1` and `?preview=v2` without redeploying.
- **V2 Interactive Showcase**:
  - 3D spotlight intro (`Tub3DIntroCanvas`) with a pull-string switch that transitions into the main stage.
  - Responsive turntable layout: horizontal arc on desktop/16:9 screens and centered vertical slides on mobile/9:16 portrait viewports, with wheel, scroll, and touch-drag support.
  - Interactive 3D rotary dial modals (`RotaryDialModal`) for Experience, Projects, Academics, and Credentials, plus a 16:9 detail view.
  - Particle weather layer (`WeatherEffectsOverlay`) with cursor wake, slide-wind coupling, and PNG alpha-mask sticker collision.
  - Hidden hammer and Oni boss-fight easter egg (`HammerCursorOverlay`, `OniBossBattle`) with projectile deflection and screen-shake feedback.
- **Credentials with Clickable Previews & PDFs**: Every certificate and digital badge stores both its original PDF (`/media/certificates/:file`) and a WebP preview thumbnail (`/media/logos/:file`). Clicking a preview opens the attached PDF in both V1 and V2.
- **LaTeX Resume Studio & A4 PDF Export**: Builds and snapshots LaTeX resumes (`GET /resume.tex`) directly from live profile, CGPA history, projects, and credentials, paired with a clean A4 print/preview view at `/resume`.
- **Hardened Admin Studio (`/admin`)**:
  - PBKDF2 password hashing, HTTP-only session cookies, CSRF token enforcement, rate limiting, and optional TOTP 2FA.
  - Tamper-evident SHA-256 hash-chained audit logs (`audit_logs`) with JSON export and chain verification.
  - Magic-byte upload validation (`server/utils/fileValidation.ts`), drag-and-drop ordering, and live theme/copy customization stored per version in `site_customization`.
- **Dual Database & Storage Support**: Uses Neon PostgreSQL and Neon Object Storage (`@aws-sdk/client-s3`) in production, with automatic local SQLite (`node:sqlite`) and `uploaded_assets` fallback when running offline.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Framer Motion, React Router 7, Lucide icons
- **Backend**: Node.js (>=24), Express 5, Zod, Multer, Helmet
- **Database & Storage**: Neon PostgreSQL (`pg`), Neon Object Storage (`@aws-sdk/client-s3`), local SQLite (`node:sqlite`)

## Project Structure

```text
├── api/                 # Vercel serverless entrypoint
├── server/
│   ├── app.ts           # Express setup, /data/portfolio.json, /resume.tex, /healthz, /readyz
│   ├── db/              # Postgres/SQLite schema init, client wrapper, seed data
│   ├── middleware/      # Session auth, CSRF, CORS, rate limiting, security headers
│   ├── routes/          # /api/auth, /api/admin, /media
│   └── utils/           # File magic-byte validation, TOTP, audit hash chain, S3 helper
├── src/
│   ├── App.tsx          # Version routing between V1, V2, and admin (?preview=v1|v2)
│   ├── V1App.tsx        # V1 public portfolio and V1 admin studio
│   ├── components/      # V1 sections, customizer studio, resume sheet preview
│   └── v2/              # V2 pages (Home, Projects, Credentials, Skills, Academics, Resume) & admin
├── scripts/             # bootstrap-admin.ts, sync-image-elements.ts, backup-db.mjs, security-check.mjs, generate-sbom.mjs
├── tests/             # Security and API integration test suite
├── neon.ts              # Neon Infrastructure-as-Code config (private uploads bucket)
└── vercel.json          # Vercel build and rewrite rules
```

## Local Development

1. Copy `.env.example` to `.env` and set `SESSION_SECRET` and `CSRF_SECRET` (at least 32 characters each). Leave `DATABASE_URL` unset to use local SQLite (`./storage/portfolio.db`).
2. Install dependencies and create an admin account:

```bash
npm install
ADMIN_INITIAL_PASSWORD="YourStrongPassword!1" npm run bootstrap:admin
```

3. Start the API server and Vite dev client in separate terminals:

```bash
npm run dev:server
npm run dev:client
```

4. Optional: sync local assets and metadata from `image-elements/` into Postgres/SQLite:

```bash
npx tsx scripts/sync-image-elements.ts
```

## Verification & Checks

```bash
npm run typecheck
npm run build
npm test
npm run security:check
```

See [DEPLOYMENT.md](DEPLOYMENT.md) and [RUNBOOK.md](RUNBOOK.md) for deployment, backup, and incident response procedures.
