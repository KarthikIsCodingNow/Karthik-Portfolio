import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const failures = [];

function check(condition, message) {
  if (!condition) {
    failures.push(message);
  }
}

// 1. Lockfile & single package manager
const lockPath = path.join(root, 'package-lock.json');
check(fs.existsSync(lockPath), 'package-lock.json must exist');
check(!fs.existsSync(path.join(root, 'yarn.lock')), 'yarn.lock must not exist');
check(!fs.existsSync(path.join(root, 'pnpm-lock.yaml')), 'pnpm-lock.yaml must not exist');

// 2. Pinned dependency versions & hallucinated-package verification
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lock = fs.existsSync(lockPath)
  ? JSON.parse(fs.readFileSync(lockPath, 'utf8'))
  : { packages: {} };

for (const section of ['dependencies', 'devDependencies']) {
  for (const [name, version] of Object.entries(pkg[section] || {})) {
    check(
      !/^[\^~*]|latest/i.test(version),
      `Unpinned version in ${section}: ${name}@${version}`
    );
    const lockEntry = lock.packages?.[`node_modules/${name}`];
    check(
      Boolean(lockEntry),
      `Missing lockfile entry for ${name} (possible unverified/hallucinated package)`
    );
    if (lockEntry) {
      check(
        typeof lockEntry.resolved === 'string' &&
          lockEntry.resolved.startsWith('https://registry.npmjs.org/'),
        `Package ${name} must resolve from https://registry.npmjs.org/`
      );
      check(
        typeof lockEntry.integrity === 'string' &&
          /^sha(256|512)-/.test(lockEntry.integrity),
        `Package ${name} missing SHA integrity hash in package-lock.json`
      );
    }
  }
}

// 3. Secrets hygiene checks
check(fs.existsSync(path.join(root, '.env.example')), '.env.example must exist');
const gitignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
check(gitignore.includes('.env'), '.gitignore must exclude .env');

// 4. Dockerfile pinned image (not :latest)
const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
check(!/FROM\s+\S+:latest/i.test(dockerfile), 'Dockerfile must not use :latest tag');
check(/USER\s+node/i.test(dockerfile), 'Dockerfile must run as non-root USER node');

// 5. SAST & Secret Scan across source files
function walk(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full));
    } else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const sourceFiles = [
  ...walk(path.join(root, 'src')),
  ...walk(path.join(root, 'server')),
  ...walk(path.join(root, 'api')),
  ...walk(path.join(root, 'scripts')),
];

const SECRET_PATTERNS = [
  { name: 'AWS Access Key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub PAT', re: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/ },
  { name: 'Private Key Header', re: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'OpenAI/Anthropic Key', re: /\bsk-(ant-|proj-)?[A-Za-z0-9_-]{24,}\b/ },
];

for (const file of sourceFiles) {
  const rel = path.relative(root, file);
  if (rel === 'scripts/security-check.mjs') continue;
  const content = fs.readFileSync(file, 'utf8');
  check(!/\beval\s*\(/.test(content), `SAST: eval() found in ${rel}`);
  check(!/\bnew\s+Function\s*\(/.test(content), `SAST: new Function() found in ${rel}`);
  check(!/dangerouslySetInnerHTML/.test(content), `SAST: dangerouslySetInnerHTML found in ${rel}`);
  check(!/\.innerHTML\s*=/.test(content), `SAST: innerHTML assignment found in ${rel}`);
  check(!/Access-Control-Allow-Origin['":\s]+\*/.test(content), `SAST: Wildcard CORS found in ${rel}`);
  check(!/rejectUnauthorized\s*:\s*false/.test(content), `SAST: TLS verification disabled in ${rel}`);
  check(!/db\.(prepare|exec)\(\s*`[^`]*\$\{/.test(content), `SAST: Potential SQL interpolation in ${rel}`);
  if (rel.startsWith('server/utils/crypto')) {
    check(!/Math\.random\s*\(/.test(content), `SAST: Non-cryptographic Math.random() in ${rel}`);
  }
  for (const pat of SECRET_PATTERNS) {
    check(!pat.re.test(content), `Secret scan: ${pat.name} pattern detected in ${rel}`);
  }
}

if (failures.length > 0) {
  console.error('Security readiness checks failed:');
  for (const f of failures) console.error(` - ${f}`);
  process.exit(1);
}

console.log(
  `All SAST, secret-scan, and supply-chain checks passed (${sourceFiles.length} source files scanned).`
);
