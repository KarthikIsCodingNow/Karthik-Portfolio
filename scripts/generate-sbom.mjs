import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));

const components = [];
for (const [pkgPath, meta] of Object.entries(lock.packages || {})) {
  if (!pkgPath.startsWith('node_modules/')) continue;
  const name = pkgPath.replace(/^node_modules\//, '');
  const version = meta.version || '0.0.0';
  const purl = `pkg:npm/${name.startsWith('@') ? encodeURIComponent(name) : name}@${version}`;

  const hashes = [];
  if (typeof meta.integrity === 'string' && meta.integrity.includes('-')) {
    const [alg, b64] = meta.integrity.split('-');
    const hex = Buffer.from(b64, 'base64').toString('hex');
    hashes.push({
      alg: alg.toUpperCase().replace('SHA', 'SHA-'),
      content: hex,
    });
  }

  components.push({
    type: 'library',
    name,
    version,
    purl,
    scope: meta.dev ? 'optional' : 'required',
    ...(hashes.length > 0 ? { hashes } : {}),
  });
}

const sbom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  serialNumber: `urn:uuid:${crypto.randomUUID()}`,
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    component: {
      type: 'application',
      name: pkg.name,
      version: pkg.version,
    },
  },
  components,
};

const outDir = path.join(root, 'dist');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'sbom.cdx.json');
fs.writeFileSync(outPath, JSON.stringify(sbom, null, 2) + '\n');
console.log(`Generated CycloneDX 1.5 SBOM with ${components.length} components at dist/sbom.cdx.json`);
