set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

MODE="prod"
if [[ "${1:-}" == "--dev" ]]; then
  MODE="dev"
elif [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  cat <<'EOF'
Usage: ./run.sh [--dev]

Starts Karthikeya Ganugula's Portfolio & Admin Vault locally.
  (default)  Builds client & server if needed and starts on http://localhost:3000
  --dev      Starts Express API (port 3000) + Vite dev server (port 5173)
EOF
  exit 0
fi

# 1. Install dependencies if missing
if [[ ! -d "node_modules" ]]; then
  echo "→ Installing dependencies..."
  npm ci
fi

# 2. Initialize local .env from .env.example with fresh cryptographic secrets if missing
if [[ ! -f ".env" ]]; then
  echo "→ Creating .env with generated SESSION_SECRET and CSRF_SECRET..."
  cp .env.example .env
  SESSION_VAL="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
  CSRF_VAL="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
  node -e "
    const fs = require('fs');
    let text = fs.readFileSync('.env', 'utf8');
    text = text.replace(/^SESSION_SECRET=.*$/m, 'SESSION_SECRET=' + process.argv[1]);
    text = text.replace(/^CSRF_SECRET=.*$/m, 'CSRF_SECRET=' + process.argv[2]);
    fs.writeFileSync('.env', text, { mode: 0o600 });
  " "$SESSION_VAL" "$CSRF_VAL"
fi

# Load .env variables into current shell
set -a
# shellcheck disable=SC1091
source .env
set +a

# 3. Bootstrap admin account if no admin exists yet in SQLite
ADMIN_COUNT="$(node --input-type=module -e "
  import fs from 'node:fs';
  import path from 'node:path';
  import { DatabaseSync } from 'node:sqlite';
  const dbPath = path.resolve(process.env.DATABASE_PATH || './storage/portfolio.db');
  if (!fs.existsSync(dbPath)) { console.log(0); process.exit(0); }
  const db = new DatabaseSync(dbPath);
  const row = db.prepare(\"SELECT COUNT(*) AS c FROM users WHERE role = 'admin'\").get();
  console.log(row?.c || 0);
" 2>/dev/null || echo 0)"

if [[ "$ADMIN_COUNT" == "0" ]]; then
  echo "→ No admin account found yet. Let's create one for /admin:"
  npm run bootstrap:admin
fi

# 4. Run in requested mode
if [[ "$MODE" == "dev" ]]; then
  echo "→ Starting dev servers (Frontend: http://localhost:5173 | API: http://localhost:${PORT:-3000})..."
  trap 'kill 0' EXIT
  npm run dev:server &
  npm run dev:client &
  wait
else
  if [[ "${1:-}" != "--no-build" ]]; then
    echo "→ Building client and server..."
    npm run build
  fi
  echo "→ Starting server at http://localhost:${PORT:-3000} (Admin Vault: http://localhost:${PORT:-3000}/admin)"
  exec node dist-server/index.js
fi
