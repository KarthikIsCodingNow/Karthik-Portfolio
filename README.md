# Karthik-Portfolio

Personal portfolio web application and admin CMS for Karthikeya Ganugula. It ships two switchable public interfaces—V1 (an editorial single-page layout) and V2 (an interactive 3D intro and rotary dial showcase)—backed by one Express API, PostgreSQL (Neon), and S3-compatible object storage.

Live site: https://karthikeyag.vercel.app

## Stack

- **Frontend**: React 19, TypeScript, Vite 8, Framer Motion, React Router
- **Backend**: Node.js (>=24), Express 5, Zod, Multer
- **Database**: Neon PostgreSQL (`pg`) in production, with automatic local SQLite (`node:sqlite`) fallback when `DATABASE_URL` is unset
- **Asset Storage**: Neon Object Storage (`@aws-sdk/client-s3`) with `uploaded_assets` table fallback in Postgres/SQLite

## Project Structure

```text
├── api/                 # Vercel serverless entrypoint
├── server/
│   ├── app.ts           # Express setup, /data/portfolio.json, /resume.tex
│   ├── db/              # Schema init, SQLite/Postgres client wrapper, seed data
│   ├── middleware/      # Session auth, CSRF, CORS, rate limiting, security headers
│   ├── routes/          # /api/auth, /api/admin, /media
│   └── utils/           # File magic-byte validation, TOTP, audit hash chain, S3 helper
├── src/
│   ├── App.tsx          # Routes between V1, V2, and admin views (?preview=v1|v2)
│   ├── V1App.tsx        # V1 public portfolio and V1 admin studio
│   ├── components/      # V1 UI sections, customizer, resume sheet preview
│   └── v2/              # V2 pages (Home, Projects, Credentials, Skills, Academics, Resume) & admin
├── scripts/             # bootstrap-admin.ts, backup-db.mjs, security-check.mjs, generate-sbom.mjs
├── tests/               # Security and API integration tests
├── neon.ts              # Neon Infrastructure-as-Code config (private uploads bucket)
└── vercel.json          # Vercel build and rewrite rules
```

## Key Features

- **Dual Frontend Versions**: Toggle between V1 and V2 from either admin panel (`PATCH /api/admin/version`) or preview directly via `?preview=v1` and `?preview=v2`.
- **Admin CMS (`/admin`)**: Session-cookie authentication with PBKDF2 passwords, CSRF tokens, optional TOTP 2FA, drag-and-drop reordering, live theme customizer, and a tamper-evident SHA-256 chained audit log.
- **Projects & Credentials**: Projects store cover images, tech stacks, periods, and repo links. Certificates and digital badges store both the original PDF attachment (`/media/certificates/:file`) and a preview image (`/media/logos/:file`) that opens the PDF on click in both V1 and V2.
- **Resume Studio**: Generates and snapshots LaTeX resumes (`GET /resume.tex`) from stored profile, CGPA history, projects, and credentials.

## Local Development

1. Copy `.env.example` to `.env` and fill in `SESSION_SECRET` and `CSRF_SECRET` (at least 32 characters each). Leave `DATABASE_URL` empty to use local SQLite in `./storage/portfolio.db`.
2. Install dependencies and bootstrap an admin account:

```bash
npm install
ADMIN_INITIAL_PASSWORD="YourStrongPassword!1" npm run bootstrap:admin
```

3. Run the API server and Vite dev server in separate terminals:

```bash
npm run dev:server
npm run dev:client
```

## Build & Checks

```bash
npm run typecheck
npm run build
npm test
npm run security:check
```

See [DEPLOYMENT.md](DEPLOYMENT.md) and [RUNBOOK.md](RUNBOOK.md) for deployment and incident response notes.
