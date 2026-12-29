# Portfolio 101 — Complete Technical Architecture & Engineering Guide (`Portfolio-V1`)

This document is a comprehensive technical breakdown of every language, framework, runtime system, database table, rendering technique, physics solver, shader, security layer, and asset pipeline powering **Karthikeya Ganugula's Multi-Version Portfolio** inside [`Portfolio-V1/`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1).

All generations — **V1**, **V2**, and **V3** (`v3.1`, `v3.2`, `v3.3`, and `v3.4`) — coexist inside a single unified repository, share a single Express + Neon PostgreSQL backend, share the same live CMS/media pipeline, and deploy together as one Vercel project (`karthik-portfolio`).

---

## Table of Contents

1. [System Overview & Why These Technologies Were Chosen](#1-system-overview--why-these-technologies-were-chosen)
2. [How V1, V2 & V3 Link Together and Coexist](#2-how-v1-v2--v3-link-together-and-coexist)
3. [Shared Backend, Dual-Engine Database, Auth & Security](#3-shared-backend-dual-engine-database-auth--security)
4. [Shared Frontend Subsystems (Loaders, Tactile/Audio, Resume)](#4-shared-frontend-subsystems-loaders-tactileaudio-resume)
5. [Portfolio V1 — Velvet Maroon Editorial & Kinetic Showcase](#5-portfolio-v1--velvet-maroon-editorial--kinetic-showcase)
6. [Portfolio V2 — Kinetic Oblique Canvas, Physics Ballpit & Gamified Boss](#6-portfolio-v2--kinetic-oblique-canvas-physics-ballpit--gamified-boss)
7. [Portfolio V3 — Iterative Evolution (`v3.1` → `v3.4`)](#7-portfolio-v3--iterative-evolution-v31--v34)
   - [V3.1 — Digital Diary & Windows 98 Desktop](#71-v31--digital-diary--windows-98-desktop)
   - [V3.2 — Monochrome Brutalist ASCII Terminal](#72-v32--monochrome-brutalist-ascii-terminal)
   - [V3.3 — Open-Village 3D RPG (Rollback Build)](#73-v33--open-village-3d-rpg-rollback-build)
   - [V3.4 — Six Floating Islands, Rapier 3D Flight & Living Ecosystem](#74-v34--six-floating-islands-rapier-3d-flight--living-ecosystem)
8. [Build Tooling, Compression, Testing & Deployment Pipeline](#8-build-tooling-compression-testing--deployment-pipeline)

---

## 1. System Overview & Why These Technologies Were Chosen

| Layer | Technologies & Versions | Purpose & Why Chosen |
| --- | --- | --- |
| **UI Framework** | **React `19.3.1`**, **TypeScript `5.9.3`**, **React Router `7.13.1`** | Declarative component architecture with strict static typing across three distinct frontends and a shared admin portal. |
| **Bundler & Dev Server** | **Vite `8.3.8`**, **`@vitejs/plugin-react` `6.3.0`** | Instant HMR in development, code splitting (`lazy()` + Rolldown chunk groups) so V1/V2 visitors never download the 4.3 MB Rapier/Three.js bundle unless entering V3. |
| **3D Graphics & Post-FX** | **Three.js `0.188.0`**, **WebGL2**, custom **GLSL shaders** | Drives V3.3 and V3.4 worlds, skeletal GLB rigs, instanced foliage/particles, `EffectComposer` bloom/output passes, and custom `onBeforeCompile` vertex/fragment shaders. |
| **3D Physics Engine** | **`@dimforge/rapier3d-compat` `0.21.0` (WebAssembly)** | Deterministic fixed-timestep (`60 Hz`) rigid-body physics in Rust/WASM for V3.4's floating island thrusters, jetpack forces, convex hull colliders, and landing momentum transfer. |
| **2D Motion & UI Animation** | **`framer-motion` `12.38.0`**, **HTML5 Canvas 2D** | Powers V2's spring-damped turntable, magnetic rotary dial, viscous cursor, software 3D tub renderer, ballpit collisions, Oni boss fight, and V1's GPU-composited Genie warp. |
| **Acoustics & Audio** | **Web Audio API (`AudioContext`)** | Zero-latency procedural click/thud/pop/jetpack rumble/wind synthesis in [`TactileEngine.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/lib/tactile/TactileEngine.ts), [`jetpackAudio.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/audio/jetpackAudio.ts), and [`cozyAudioEngine.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/audio/cozyAudioEngine.ts). |
| **Backend API** | **Express `5.3.0`** on **Node.js ESM (`24.x`/`26.x`)** | Lightweight REST API, session/MFA auth, CSRF/CORS/Helmet security middleware, `/data/portfolio.json` aggregator, `/media/*` asset streaming, and Vercel serverless entry [`api/index.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/api/index.ts). |
| **Databases** | **Neon PostgreSQL (`pg` `8.23.1`)** + **Local SQLite (`node:sqlite`)** | Production serverless Postgres on Neon with automatic local SQLite (`WAL` mode) fallback during offline development, unified via [`DbClient`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/db/client.ts). |
| **Object Storage** | **`@aws-sdk/client-s3` `3.1184.0`** (Neon Object Storage) + Postgres `BYTEA` | Durable multi-tier asset storage for project covers, issuer logos, PDF certificates, and custom V2/V3 site images/skins. |
| **Validation & Security** | **Zod `4.6.7`**, **Helmet `8.3.0`**, **`express-rate-limit` `8.7.5`**, Node `crypto` (`scrypt`, `SHA-256`, `HMAC`) | Strict input schema validation, CSP headers, timing-safe auth, TOTP MFA, and tamper-evident hash-chained audit logs. |
| **Typography & Telemetry** | **Fontsource** self-hosted fonts + **`@vercel/analytics`**, **`@vercel/speed-insights`** | Eliminates external font requests (`font-src 'self'` CSP compliance) while bundling `Plus Jakarta Sans`, `Inter`, `JetBrains Mono`, `IBM Plex Mono`, `Space Mono`, `Archivo Black`, `Instrument Serif`, and `Cormorant Garamond`. |

---

## 2. How V1, V2 & V3 Link Together and Coexist

Rather than maintaining three separate deployments or diverging schemas, the application uses a **single lazy-loading root shell** in [`src/App.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/App.tsx) backed by a shared database endpoint.

### Version Resolution Precedence

On initial mount, [`App.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/App.tsx) determines which generation to render without reloading the backend:

1. **Direct V3 Path (`/skies`, `/skies/*`) or Query (`?preview=v3.1`..`v3.4`, `?preview=v3`):** Immediately mounts [`src/V3App.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/V3App.tsx) (which defaults to `v3.4` and supports instant rollback to `v3.1`, `v3.2`, or `v3.3`), skipping the V1/V2 loader screen because V3 manages its own cloud/ASCII/Win98 intro.
2. **Admin Override (`?admin=v1|v2` on `/admin/*`):** Switches between the V1 and V2 Admin dashboards while managing the exact same Postgres tables.
3. **Preview Query (`?preview=v1|v2`):** Lets administrators or visitors preview V1 or V2 directly regardless of the global default.
4. **Live Database Setting (`activeVersion` from `GET /data/portfolio.json`):** Stored in `site_settings.active_version` (`'v1' | 'v2' | 'v3'`) and toggleable from the Admin UI, deciding what `/` serves by default.

```mermaid
flowchart TD
    Req["Browser Request (/, /skies, /admin, ?preview=...)"] --> App["src/App.tsx (Lazy Router & Version Resolver)"]
    App --> API["GET /data/portfolio.json"]
    API --> Express["Express 5 (server/app.ts / api/index.ts)"]
    Express --> DB["Neon Postgres / SQLite Fallback"]

    App -->|"activeVersion = v1 or ?preview=v1"| V1["src/V1App.tsx (Velvet Editorial)"]
    App -->|"activeVersion = v2 or ?preview=v2"| V2["src/v2/V2App.tsx (Kinetic Oblique + Ballpit + Boss)"]
    App -->|"activeVersion = v3 or /skies or ?preview=v3.*"| V3["src/V3App.tsx"]

    V3 -->|"v3.1"| V31["src/v3_1/V3App.tsx (Win98 Diary)"]
    V3 -->|"v3.2"| V32["src/v3_2/V3_2App.tsx (ASCII Terminal)"]
    V3 -->|"v3.3"| V33["src/v3_3/V3_3App.tsx (Village RPG)"]
    V3 -->|"v3.4 (default)"| V34["src/v3_4/V3_4App.tsx (Six Floating Islands + Rapier)"]

    V34 -->|"Elevated 3D Banner Screen"| Banner["PocketV2Banner.tsx (Live V2 Inside V3 Frame)"]
    V2 -->|"Slide 1 Desktop Link: Wanna Play?"| V34
```

### Style & State Isolation Between Coexisting Versions

- **Root HTML Class Switching:** [`V1App.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/V1App.tsx) toggles `document.documentElement.classList` (`portfolio-v1`) and favicon (`/velvet-mark.svg`), while [`V2App.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/V2App.tsx) switches to `portfolio-v2` and `/favicon.svg`.
- **Isolated Customization Rows:** `site_customization` stores **two independent rows** (`version = 'v1'` and `version = 'v2'`), parsed by separate schemas ([`server/utils/customization.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/utils/customization.ts) vs [`server/utils/customizationV2.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/utils/customizationV2.ts)) so theme edits in V2/V3 never corrupt V1 colors or typography.
- **Embedding V2 Inside V3.4's 3D Banner:** Rather than re-implementing cards and pagination inside WebGL/Canvas only, [`PocketV2Banner.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/components/PocketV2Banner.tsx) wraps live V2 pages inside `<MemoryRouter>` and `.v34-embedded-v2-scope` CSS containment, disabling V2's global ballpit/hammer/Oni overlays (`isBannerEmbedded={true}`) while inheriting V2's weather effects, V2 slide layouts, and custom rotary card carousels directly inside the projected 3D banner screen rectangle.

---

## 3. Shared Backend, Dual-Engine Database, Auth & Security

### Express Server & Serverless Packaging

- [`server/app.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/app.ts) builds the Express app for both standalone execution ([`server/index.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/index.ts)) and Vercel serverless functions ([`api/index.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/api/index.ts), which caches the initialized app on `globalThis.__portfolioAppPromise` across warm invocations).
- **Public Read Endpoints:**
  - `GET /healthz` and `GET /readyz` (verifies database connectivity via `SELECT 1` and upload directory writability in non-serverless environments).
  - `GET /data/portfolio.json`: Rate-limited public JSON feed (`Cache-Control: no-store`) combining `profile`, `cgpaHistory`, `certificates`, `projects`, `experiences`, `skills`, `achievements`, `islandSections`, `activeVersion`, `customization`, `customizationV2`, and the latest published `publicResume`.
  - `GET /resume.tex`: Streams the published LaTeX resume snapshot dynamically.
  - `GET /media/certificates/:filename`, `/media/logos/:filename`, `/media/projects/:filename`, `/media/site/:filename`: Serves uploaded files cleanly from Neon S3 Object Storage, Postgres `BYTEA` (`uploaded_assets` / `certificate_files`), or local disk fallback ([`server/routes/media.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/routes/media.ts)).

### Dual-Dialect Database Layer (`PostgreSQL` + `SQLite`)

Implemented in [`server/db/client.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/db/client.ts) and [`server/db/database.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/db/database.ts):

- **Production:** Connects to Neon PostgreSQL (`pg.Pool`, `max: 5`, TLS `rejectUnauthorized: true`).
- **Offline Local Fallback:** When running locally (`!VERCEL`) without reachable Postgres, automatically initializes Node's built-in `node:sqlite` (`DatabaseSync`) with `PRAGMA journal_mode = WAL`, `foreign_keys = ON`, and `busy_timeout = 5000`.
- **Transparent SQL Compatibility:** Queries use `?` placeholders across routes; the Postgres wrapper rewrites placeholders to `$1, $2, ...` while **ignoring `?` characters inside single-quoted string literals**.
- **Complete Schema (`17` Core Tables + Snapshots):**
  - **Identity & Auth:** `users` (`password_hash`, `role`, `totp_secret`, `totp_enabled`, `failed_login_attempts`, `locked_until`), `sessions` (`token_hash`, `csrf_token`, `expires_at`), `password_reset_tokens`.
  - **Portfolio Entities:** `portfolio_profile` (education down to Class X/XII + CGPA), `cgpa_history`, `certificates` (certs & badges + attachment/logo metadata), `projects` (stack, metrics, repo links, media), `experiences`, `skills_entries`, `achievements`, `island_sections` (V3.4 island metadata synced cleanly with CMS).
  - **Storage & Snapshots:** `uploaded_assets` (`BYTEA`), `certificate_files` (`BYTEA`), `resume_snapshots` (`latex_source` + `summary_json`), `portfolio_rollback_snapshots` (full-state JSON snapshots supporting non-destructive rollback with automatic pre-restore backups).
  - **Configuration & Compliance:** `site_customization` (`v1` and `v2` JSON configs), `site_settings` (`active_version`), and `audit_logs`.
- **Non-Destructive Seeding:** [`server/db/seed.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/db/seed.ts) and [`server/db/backfillV341.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/db/backfillV341.ts) check `SELECT COUNT(*)` and use `ON CONFLICT DO NOTHING` so production restarts never overwrite or clear live database records.

### Security Architecture

- **HTTP Security Headers ([`server/middleware/securityHeaders.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/middleware/securityHeaders.ts)):** Helmet v8 strict CSP (`default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval' blob:` for Rapier WASM compilation, `font-src 'self'`, `frame-src 'none'`, `frame-ancestors 'none'`, `object-src 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS (`max-age=31536000; includeSubDomains; preload`), `Permissions-Policy` locking down camera/mic/geo/USB/sensors, plus HTTPS `301` redirect behind proxies.
- **Cryptography & Sessions ([`server/utils/crypto.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/utils/crypto.ts), [`server/routes/auth.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/routes/auth.ts)):** Passwords hashed with Node `crypto.scryptSync` (`N=16384, r=8, p=1`, 16-byte random salt, 64-byte key) checked via constant-time `crypto.timingSafeEqual`. Sessions stored as SHA-256 digests (`token_hash`), paired with CSRF double-submit cookies (`GET /api/auth/csrf`), optional TOTP MFA ([`totp.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/utils/totp.ts)), and a **5-failure 15-minute account lockout**.
- **Tamper-Evident Audit Chain ([`server/utils/audit.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/utils/audit.ts)):** Every admin mutation links cryptographically to the previous log row (`prev_hash` starting from `'GENESIS'` → `entry_hash = sha256(JSON.stringify(payload))`), capturing before/after JSON snapshots.
- **Upload Defense ([`server/utils/fileValidation.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/utils/fileValidation.ts)):** Rejects path traversal via `resolveSafeUploadPath`, validates binary **magic bytes** (PDF, PNG, JPEG, WebP) rather than trusting file extensions, and serves uploads cleanly with sandboxed `Content-Security-Policy: default-src 'none'; sandbox`.

---

## 4. Shared Frontend Subsystems (Loaders, Tactile/Audio, Resume)

### Unified Adaptive Loader & Fluid Physics ([`PortfolioLoaderScreen.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/components/PortfolioLoaderScreen.tsx))

Cached theme hints in `localStorage` (`kg_loader_theme_v1`) allow the loader to paint immediately in the active theme's colors before `/data/portfolio.json` finishes arriving:

- **V1 Fill Mode:** Displays the primary theme color rising from bottom to top over a dynamically computed lighter tint (`deriveLighterSecondaryThemeColor` using WCAG relative luminance), slicing a huge two-digit Helvetica numeral across both halves using synchronized `clip-path: inset(...)` while simulating **gravity + Archimedes buoyancy + viscous fluid drag + wave tilt** on the numeral (`[0]` drops onto the dry floor, then floats upward buoyantly with the rising fill).
- **V2 Liquid Tank / 2D & 3D Ballpit Modes:**
  - `liquid`: Multi-column **1D shallow-water heightfield wave solver** (`disp[]`, `vel[]`, pointer disturbance impulse, two-pass neighbor wave propagation, and meniscus highlight gradient) lifting the buoyant numeral dynamically.
  - `balls-2d` / `balls-3d`: Substepped Verlet/Euler falling-ball physics with radial elastic collisions, cursor repulsion/attraction mass, and spherical shading gradients.

### Synthesized Multi-Sensory Tactile Engine ([`TactileEngine.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/lib/tactile/TactileEngine.ts) & [`useTactile.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/hooks/useTactile.ts))

- Uses a single delegated pointer/keyboard listener watching `data-tactile` attributes (`selection`, `impact`, `soft`, etc.) with 22–28 ms cooldown guards.
- Synthesizes clean woody clicks, low-frequency thuds, and bandpass-filtered noise impacts directly through `AudioContext` oscillators and `BiquadFilterNode`s without needing external MP3 clicks, synchronized with `navigator.vibrate` haptics when enabled.

### Live LaTeX Resume Pipeline ([`resumeLatex.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/server/utils/resumeLatex.ts) & [`ResumeSheetPreview.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/components/ResumeSheetPreview.tsx))

- Converts live database rows into valid `.tex` source (`GET /resume.tex`) with automatic LaTeX special-character escaping (`&`, `%`, `$`, `#`, `_`, `{`, `}`, `~`, `^`, `\`), supporting snapshot versioning and browser print-to-PDF export (`@media print` stylesheets stripping interactive chrome cleanly).

---

## 5. Portfolio V1 — Velvet Maroon Editorial & Kinetic Showcase

Located in [`src/V1App.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/V1App.tsx), [`src/pages/`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/pages), [`src/components/`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/components), and [`src/styles/velvet-maroon.css`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/styles/velvet-maroon.css).

- **Design Language:** Warm editorial contrast combining `Archivo Black` display headings, `Instrument Serif` / `Cormorant Garamond` accents, `Plus Jakarta Sans` UI text, and `JetBrains Mono` metadata ledgers.
- **Scroll-Driven MacOS Genie Funnel Effect ([`HeroPortraitGenie.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/components/HeroPortraitGenie.tsx) & [`titleSpritePrepare.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/utils/titleSpritePrepare.ts)):**
  - Pre-renders the hero title sprite + portrait cutout into offscreen canvases indexed by stable content hashes.
  - Crossing scroll thresholds (`48px` down / `22px` up) triggers a 740 ms 60 fps **per-scanline horizontal S-curve funnel warp** (`drawGenieSprite`), sucking both the hero portrait and display title smoothly into a compact floating profile dock (`FloatingProfileDock`) anchored top-right on desktop or bottom-center on mobile.
- **Zone-Reactive Negative-Filter Cursor ([`CustomCursor.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/components/CustomCursor.tsx)):** Tracks `pointer: fine` devices (`Intersection` / DOM zone detection across `#hero`, `#marquee`, `#projects`, `#skills`, `#contact`, `.vm-admin-shell`), shifting cursor scale and ring color dynamically over media, marquee tokens, and clickable controls.
- **V1 Customizer & Admin ([`FrontendCustomizerStudio.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/components/FrontendCustomizerStudio.tsx)):** Color wheel picker, live preview iframe/frame, drag/modal reordering ([`ReorderModal.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/components/ReorderModal.tsx)), clipboard paste uploads (`ClipboardFileZone.tsx`), and live LaTeX resume generation.

---

## 6. Portfolio V2 — Kinetic Oblique Canvas, Physics Ballpit & Gamified Boss

Located in [`src/v2/`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2), built around crisp editorial minimalism, tactile hardware physics, and hidden playful depth.

- **Client Routing (`BrowserRouter`):** Dedicated routes for `/`, `/projects`, `/academics`, `/credentials`, `/skills`, `/resume`, and `/admin/*` alongside a horizontal slide turntable on `/`.
- **Custom 3D Polygonal Tub Intro ([`Tub3DIntroCanvas.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/components/Tub3DIntroCanvas.tsx)):**
  - Instead of loading Three.js on V2, renders a lightweight **pure Canvas 2D software 3D pipeline** (`Vec3`, vector cross/dot products, perspective projection, painter's sorting, and lighting normals) showing a configurable multi-sided (`tubSides`) container holding bouncing 3D spheres that react to mouse tilt and mobile gyroscope orientation before bursting out when triggered.
- **Physics Ballpit & Sphere Logo Baking ([`BackgroundSpheresCanvas.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/components/BackgroundSpheresCanvas.tsx), [`sphereLogoBake.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/lib/sphereLogoBake.ts)):**
  - Simulates 2D/3D-shaded floating/orbiting spheres (`ballpit`, `antigravity`, `orbit`, `explode`) with baked high-contrast skill & tech logos projected spherically onto each ball.
  - Exposes live ball screen coordinates via [`ballCursorBridge.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/lib/ballCursorBridge.ts) so the **Viscous Liquid Cursor** ([`ViscousCursor.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/components/ViscousCursor.tsx)) continuously samples underlying ball colors and flips its orbit ring & core ink (`findContrastingCursorColors`) in real time while applying velocity-stretched spring magnetism (`applyMagneticSnap`).
- **Oblique Turntable & Tactile Rotary Dial ([`HomePage.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/pages/HomePage.tsx), [`RotaryDialModal.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/components/RotaryDialModal.tsx)):**
  - Uses Framer Motion `useMotionValue` + `useSpring` to sweep full portfolio slides along an oblique rotary arc, tracked by a live miniature spatial radar ([`Minimap.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/components/Minimap.tsx)).
  - Object lists (`Projects`, `Credentials`, `Academics`) support **3 switchable 3D/2D modes**: **Flat Circular Wheel** (tilted `rotateX(67deg)` fan controlled by a rotatable knob + Apple rubber-band drag + 1D magnetic detents), **Standing Polygon Cylinder** (`preserve-3d` vertical ring), and **Classic List View**, dynamically scaled via `ResizeObserver` inside both standalone V2 and V3.4's embedded banner.
- **Gamified Easter Egg — Physics Hammer & 16-Bit Oni Boss Fight ([`HammerCursorOverlay.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/components/HammerCursorOverlay.tsx) & [`OniBossBattle.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/components/OniBossBattle.tsx)):**
  - Equipping the outline-processed hammer cursor lets visitors physically smash background spheres into flying polygonal glass shards; fracturing enough spheres (tracked by `sandClockProgress`) awakens the **Oni Boss**, spawning an interactive arcade battle on `<canvas>` where players deflect retro projectiles back at the boss until its pixel sprite disintegrates into falling ash particles (`sampleSpriteAshCells`) and celebratory confetti.
- **Theme, Weather & Hardware Controls:** Features [`PullStringSwitch.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/components/PullStringSwitch.tsx) (damped spring pull-cord toggling day/dark themes), [`WeatherEffectsOverlay.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/components/WeatherEffectsOverlay.tsx) (`cherry-blossom`, `rain`, `fall`, `snow`, `fireflies`), and [`CustomizerView.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v2/admin/CustomizerView.tsx) with draft buffering, Undo/Redo history, `Game (V3)` skin/island/slide customization, and database snapshots.

---

## 7. Portfolio V3 — Iterative Evolution (`v3.1` → `v3.4`)

Version 3 evolved across four preserved iterations selectable via [`src/V3App.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/V3App.tsx) (`?preview=v3.1` through `?preview=v3.4`, with `/skies` launching `v3.4`).

### 7.1 `v3.1` — Digital Diary & Windows 98 Desktop ([`src/v3_1/`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_1))

- **Visual References:** Combines custom SVG pixel iconography ([`Win98PixelIcons.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_1/components/Win98PixelIcons.tsx)), beveled Windows 98 window chrome, interactive cursor hint badges (`data-cursor-hint`), a `Win98IntroLoader` boot splash, tracking ASCII hero motif (`HeroAsciiMotif.tsx`), animated ASCII Tux stamp frames, randomized text scramble transitions (`ScrambleText.tsx`), `ArrowUp`/`ArrowDown` keyboard chapter hopping, and an interactive freehand sketchbook (`DiarySketchCanvas.tsx`).

### 7.2 `v3.2` — Monochrome Brutalist ASCII Terminal ([`src/v3_2/`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_2))

- **Full ASCII Conversion:** Every visual surface turns into live monospace character art (`JetBrains Mono` / `Space Mono`), including `AsciiBootIntro`, `AsciiDrawPad`, corner ASCII typography banners, ASCII CGPA bar gauges, and a real-time light/dark terminal toggle (`data-ascii-theme`).
- **On-Demand Canvas-to-ASCII Image Renderer ([`AsciiImage.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_2/components/AsciiImage.tsx)):** Downsamples portfolio photos/certificates into offscreen `(cols × rows)` luminance grids accounting for monospace character aspect ratio (`~0.52`), mapping brightness to dense ASCII ramps (`@#80GCLft1i;:,. ` vs ` .,:;i1tfLCG08#@`), revealing full-resolution imagery only when clicked.

### 7.3 `v3.3` — Open-Village 3D RPG (Rollback Build) ([`src/v3_3/`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_3))

- **Gameplay & Narrative (`questEngine.ts`, `navigationSystem.ts`, `worldData.ts`):** Builds a connected 3D village where the protagonist awakens after falling down stairs as an amnesiac dark silhouette (`deriveMemoryFromChapter`). Exploring districts (`Profile`, `Projects`, `Certifications`, `Education`, `Skills`, `Resume`, `Wishing Pond`) progressively restores outfit layers (`shirt → blazer → trousers → oxfords`) until memory reaches 100%, triggering a climax **7-step Stairs Boss Fight** (`stairsBossMesh.ts`) whose wood steps harden into marble as it fires block projectiles that must be deflected using shield timing (`evaluateShieldDefense`).
- Preserved untouched as an instant rollback via `/?preview=v3.3`.

### 7.4 `v3.4` — Six Floating Islands, Rapier 3D Flight & Living Ecosystem ([`src/v3_4/`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4))

The flagship default experience (`/skies` and `/?preview=v3.4`), uniting **WebAssembly rigid-body physics**, **Blender-authored + Meshopt-compressed GLBs**, **custom GLSL shaders**, **procedural + spatial Web Audio**, and **3D-projected React UI**.

#### A. 3-Stage Progressive Asset & Cloud Loading Pipeline ([`pocketAssetLoader.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/pocketAssetLoader.ts))
- **Stage 0 (Exclusive Cloud Decode):** Pre-fetches and GPU-decodes (`Image.decode()`) the 6 `340px` cloud curtain textures (`cloud_1.png`–`cloud_6.png`) before any 3D asset starts fetching, preventing half-loaded PNG strips behind floating numbers until `.clouds-ready` reveals the full cloud bank together (`click here` morph).
- **Stage 1 (Critical Playable Core):** Loads Rapier WASM (`ensureRapierInitialized()`), active sky backdrop, 3 core water VFX sheets (`ripple`, `splash`, `bubbles`), and `CORE_POCKET_ASSET_URLS` (13 essential GLBs: `six_islands_world.glb` Meshopt-compressed `2.75 MB → 226 KB`, `presentation_banner.glb` `191 KB → 48 KB`, `six_islands_player.glb`, hero trees, benches, signpost, Island 4 pond, waterfall outlet rock, rose arch, Kraken tentacle) with retry recovery and 5-concurrency throttling.
- **Stages 2 & 3 (`preloadProgressiveDetailBatches`):** Streams detail layers asynchronously after world entry without stalling startup — **Tier `flora`** (vines, grass tufts, daisies, shrubs, extra water VFX sheets) → **Tier `wildlife`** (robins, chickens, ducks, geese, rabbits, frogs, hatching eggs, rotisserie) → **Tier `ocean`** (sailboats, fishing/rowboats, surfers, buoys, seagulls) → **Tier `underwater`** (sharks, turtles, jellyfish, fish schools, corals, shipwreck) → deferred spatial `.mp3`/`.m4a` audio buffers and 3-concurrency V2 image prewarming. Each completion invokes `world.hydrateTier(tier)` idempotently.

#### B. 60 Hz Authoritative Rapier 3D Physics ([`rapierPhysics.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/rapierPhysics.ts))
- **Floating Island Stabilization:** All 6 islands (`island_01_profile` through `island_06_resume`) are dynamic Rapier rigid bodies matching convex hull geometry (`sampleIslandHullVertices`), each suspended by **4 real thruster force application points** (`addForceAtPoint`) running an altitude + roll/pitch/yaw **PID controller with anti-windup** (`thrusterNormalized[0..3]`). Landing onto an island edge physically dips and tilts the landmass while nearby thrusters flare proportionally in brightness and plume length.
- **Jetpack & Movement:** Dynamic capsule rigid body (`CapsuleCollider`, continuous collision detection) supporting single-tap jump, hold-`Space` or hold-click cursor-guided jetpack flight (`mapInputToFixedWorldXZ`), linear damping drag, ocean entry slowdown (`hitOcean`), and grounded bench snapping.

#### C. Post-Processing, Atmospheric Lighting & Custom GLSL Shaders ([`V3_4App.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/V3_4App.tsx), [`pocketWorldBuilder.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/pocketWorldBuilder.ts))
- **Render Pipeline:** `EffectComposer` → `RenderPass` → calibrated `UnrealBloomPass` → `OutputPass` with quality tiers (`low`/`medium`/`high` pixel ratios and shadow maps configurable from the Gaussian-blurred hover Graphics slider).
- **Sky-Sea Shader Dome:** Back-face sphere shader smoothly blending sky zenith, horizon mist, and deep underwater abyss (`uTop`, `uHorizon`, `uAbyss`), smoothly lerping across 1.15s between Warm Daylight and Moonlit Night (activating island lanterns, shooting comets, and orbiting light moths).
- **OnBeforeCompile Vertex & Fragment Shaders:**
  - **Jetpack Downwash + Breeze Grass Shader (`grassTuftMat`):** Displaces 780 instanced grass tufts across Islands 1, 3, and 6 via sine breeze waves AND outward radial flattening (`uJetWash`) whenever jetpack thrust blows over grass blades.
  - **Seasonal Foliage Atlas Shader (`registerWeatherTargets`):** Dynamically shifts tree canopies and plants into Cherry Blossom (`sakura` pinks + fallen petal carpets), Fall (`amber`/`rust`), Rain (`deep forest green` + heavy waves), Snow (`frost blue-white`), or Fireflies synced directly to V2's weather controls.
  - **Ocean Wave, Volumetric Waterfall & Vine Shaders:** Vertex swell ripples on translucent sea plane over sculpted seafloor ridges; quadratic-sway spring wind on edge-clinging hanging vines; 3-lobe curved volumetric waterfall geometry cascading from Island 5 into `water_splash_sheet.png` sea impact spray.
  - **Diegetic 3D Floating Controls ([`floatingControlsLegend.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/floatingControlsLegend.ts)):** Beveled extruded keycap tiles (`W A S D E SPACE`) plus individual `CONTROLS` letters floating and halogen-glowing directly on the water surface for 10 seconds before gently drifting apart across the lagoon.

#### D. Dual-Layer Minecraft Skin Rig, Ragdoll & Kraken Rescue
- **Customizable Dual-Layer Rig ([`minecraftPlayerRig.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/minecraftPlayerRig.ts)):** Procedural Three.js box rig mapped cleanly to standard **Minecraft Java 1.8+ `64×64` UV coordinates**, supporting custom uploaded/AI skins plus individual visibility toggles (`hat`, `jacket`, `sleeves`, `pants`) and articulated Jetpack Left/Right bone sockets (`Jetpack_Left_Exhaust`, `Jetpack_Right_Exhaust`) evaluated post-animation for accurate downward exhaust trails.
- **13-Joint Ragdoll & Wetness ([`characterRagdoll.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/characterRagdoll.ts), [`characterWetnessController.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/characterWetnessController.ts)):** Distributes high-velocity landing impulses anatomically across joints within cone constraints, while ocean dunks trigger decaying glossy surface wetness + water droplet trails on dry land.
- **8-State Kraken Tentacle Rescue ([`krakenRescueController.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/krakenRescueController.ts)):** When the player sinks underwater or a bird gets roasted, casts an expanding dark underwater shadow before emerging an articulated rigged tentacle (`kraken_tentacle.glb`) out of deep open water, dragging/grasping the flailing character or rotisserie chicken, and depositing the player safely clear of edges onto Island 1 near the bench.

#### E. Autonomous Living Wildlife & Ocean Ecosystem ([`wildlifeEcosystem.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/wildlife/wildlifeEcosystem.ts), [`oceanLifeManager.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/oceanLifeManager.ts))
- **Island Ecosystems:** Per-species state machines with obstacle/plate avoidance (`resolveObstacleSafeLocalXZ`, `enforceBirdWorldCollision`), strict `ISLAND_MAX_POPULATION = 5` caps, nest eggs that wobble and hatch into growing chicks/ducklings after events, and **thermal cone roasting** (`stepHeatField` turning low-flying robins/chickens/ducks caught directly under jetpack exhaust into smoking rotisserie fetched by the Kraken).
- **Ocean Fleet & Abyss:** Catmull-Rom spline paths clear of island rock cones carrying sailboats, fishing boats, rowboats (with double-strobe night navigation beacons), surfers riding individual boards extracted from `surfboards.glb` (hidden in night mode), swimmers, wheeling seagulls, and deep underwater sharks, sea turtles, jellyfish, clownfish, and coral reefs.

#### F. Elevated 3D Banner Projection (`OVERVIEW → PRESENTATION` State Machine)
- Landing physically on any of the 6 pressure plates ([`pressurePlates.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/pressurePlates.ts)) depresses the mesh, locks flight controls, and smoothly pans [`pocketCamera.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/world/pocketCamera.ts) up to [`presentation_banner.glb`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/public/models/v3_4/presentation_banner.glb) (`BANNER_WORLD_POS = (0.6, 23.6, -10.0)`).
- Every resize/frame computes `projectBannerScreenRect(camera, w, h)` to position [`PocketV2Banner.tsx`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/components/PocketV2Banner.tsx) flush inside the 3D TV bezel while docking `.rotary-dial-controls` cleanly onto the bottom wooden/brass frame rail (`bottom: -44px`). Clicking outside the banner, pressing `Escape` / `E`, or hitting `Space` smoothly returns camera control to the islands.

---

## 8. Build Tooling, Compression, Testing & Deployment Pipeline

### Bundling & Asset Pipeline
- **Vite Code Splitting ([`vite.config.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/vite.config.ts)):** Isolates `vendor-three` (~731 kB), `vendor-rapier` (~4.33 MB WASM bundle), and `vendor-motion` (~169 kB) into separate cacheable chunks while lazy-splitting `V1App`, `V2App`, `V3App`, and subpages.
- **Meshopt GLB Compression:** Static/non-rigged GLBs in `public/models/v3_4/` use `@gltf-transform/cli meshopt` (`EXT_meshopt_compression` + `KHR_mesh_quantization`) decoded at runtime by Three.js `MeshoptDecoder`, cutting static world downloads by up to ~92%.
- **Vercel Deployment ([`vercel.json`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/vercel.json)):**
  - Single project deployment routing `/api/*`, `/data/*`, `/media/*`, `/resume.tex`, `/healthz`, `/readyz` to Express serverless (`api/index.ts`, 15 s max duration) and SPA history fallbacks (`/`, `/skies`, `/admin`, `/projects`, `/academics`, `/credentials`, `/skills`, `/resume`) cleanly to `dist/index.html`.
  - Immutable `max-age=31536000` headers on `/assets/*` and `max-age=604800, stale-while-revalidate=2592000` on `/models/*`, `/textures/*`, `/audio/*`, `/slide-icons/*`.
  - Explicitly configures `"allowScripts": { "esbuild": true }` in [`package.json`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/package.json) and direct binary builds (`./node_modules/.bin/vite build && ./node_modules/.bin/tsc -p tsconfig.server.json`).

### Automated Verification Suites
1. **TypeScript Typecheck:** `npm run typecheck` checks both client (`tsconfig.json`) and server (`tsconfig.server.json`) strictly with `--noEmit`.
2. **SAST & Security Scan ([`scripts/security-check.mjs`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/scripts/security-check.mjs)):** `npm run security:check` scans all source files for hardcoded secrets, unsafe HTML/eval patterns, and supply-chain risks.
3. **Backend & API Integration Tests ([`tests/security-and-api.test.mjs`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/tests/security-and-api.test.mjs)):** `npm test` verifies 9 end-to-end suites covering CSP/CORS headers, unauthenticated API lock-down, CSRF enforcement, 5-attempt lockout & password reset, TOTP MFA, RBAC/IDOR isolation, audit hash chains, magic-byte file upload validation, Postgres `?` placeholder parsing, and V1/V2/V3 version & customization isolation.
4. **3D Scene & Physics Verification (`src/v3_4/__tests__/`):**
   - [`runPocketWorldTests.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/__tests__/runPocketWorldTests.ts) — 9 checks covering tilted plate activation, animation selection, camera framing across desktop/mobile aspect ratios, player/Kraken rigs, 8-state Kraken rescue, wetness decay, wildlife population caps, 13-joint ragdoll, banner framing, and HUD rules.
   - [`runRapierPhysicsTests.ts`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/src/v3_4/__tests__/runRapierPhysicsTests.ts) — 4 live WASM Rapier 3D simulations validating unoccupied 6-island thruster hover stability, continuous Space jetpack thrust/WASD momentum, landing dip/angular tilt recovery, and air gaps/void fall recovery.
5. **DB Operations ([`scripts/backup-db.mjs`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/scripts/backup-db.mjs), [`scripts/generate-sbom.mjs`](file:///Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V1/scripts/generate-sbom.mjs)):** Local backup automation and SBOM manifest generation.
