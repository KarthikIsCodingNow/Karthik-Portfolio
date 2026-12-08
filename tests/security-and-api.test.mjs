import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { initDatabase } from '../dist-server/db/database.js';
import { seedPortfolioIfEmpty } from '../dist-server/db/seed.js';
import { createApp } from '../dist-server/app.js';
import { hashPassword, sha256Hex } from '../dist-server/utils/crypto.js';
import { verifyAuditChain } from '../dist-server/utils/audit.js';
import { base32Decode } from '../dist-server/utils/totp.js';
import crypto from 'node:crypto';

async function createTestServer(isProd = false) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const uploadDir = path.join(tmpDir, 'uploads');

  const config = {
    nodeEnv: isProd ? 'production' : 'test',
    isProd,
    isTest: true,
    isServerless: false,
    port: 0,
    trustProxy: 1,
    corsOrigins: ['http://127.0.0.1'],
    cookieSecure: isProd,
    sessionSecret: 'a'.repeat(64),
    csrfSecret: 'b'.repeat(64),
    databasePath: dbPath,
    uploadDir,
    maxUploadBytes: 4 * 1024 * 1024,
  };

  const db = await initDatabase({
    databasePath: dbPath,
    uploadDir,
  });
  const passwordHash = hashPassword('StrongPass!2026#Test');
  const adminId = await db.insertReturningId(
    "INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'admin')",
    ['karthikeyaganugula07@gmail.com', passwordHash]
  );
  await seedPortfolioIfEmpty(db, adminId);

  const app = createApp(db, config);
  const server = http.createServer(app);

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve({
        baseUrl,
        db,
        uploadDir,
        adminId,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              db.close()
                .catch(() => {})
                .finally(() => {
                  fs.rmSync(tmpDir, { recursive: true, force: true });
                  done();
                });
            });
          }),
      });
    });
  });
}

function mergeCookies(existing, setCookieHeaders) {
  const map = new Map();
  for (const part of existing.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) map.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
  }
  for (const header of setCookieHeaders || []) {
    const first = header.split(';')[0];
    const idx = first.indexOf('=');
    if (idx > 0) map.set(first.slice(0, idx).trim(), first.slice(idx + 1).trim());
  }
  return Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

test('Security headers, CORS, and unauthenticated API lock-down', async () => {
  const ctx = await createTestServer(false);
  try {
    const pubRes = await fetch(`${ctx.baseUrl}/data/portfolio.json`);
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(pubRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(
      pubRes.headers.get('referrer-policy'),
      'strict-origin-when-cross-origin'
    );
    assert.ok(pubRes.headers.get('permissions-policy'));
    assert.ok(pubRes.headers.get('content-security-policy'));
    assert.equal(pubRes.headers.get('x-powered-by'), null);

    // Wildcard / untrusted origin rejected
    const badCors = await fetch(`${ctx.baseUrl}/api/auth/me`, {
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(badCors.status, 403);
    assert.equal(badCors.headers.get('access-control-allow-origin'), null);

    // Unauthenticated API endpoints return 401
    const unauthOverview = await fetch(`${ctx.baseUrl}/api/admin/overview`);
    assert.equal(unauthOverview.status, 401);

    const unauthMe = await fetch(`${ctx.baseUrl}/api/auth/me`);
    assert.equal(unauthMe.status, 401);
  } finally {
    await ctx.close();
  }
});

test('CSRF enforcement, login cookie flags, CGPA updates, and magic-byte upload validation', async () => {
  const ctx = await createTestServer(false);
  try {
    // 1. CSRF required on POST login
    const noCsrfLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
      }),
    });
    assert.equal(noCsrfLogin.status, 403);

    // 2. Obtain CSRF token & log in
    const csrfRes = await fetch(`${ctx.baseUrl}/api/auth/csrf`);
    assert.equal(csrfRes.status, 200);
    const { csrfToken } = await csrfRes.json();
    let cookieJar = mergeCookies('', csrfRes.headers.getSetCookie());

    const loginRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
      }),
    });
    assert.equal(loginRes.status, 200);
    const setCookies = loginRes.headers.getSetCookie();
    const sessionCookieHeader = setCookies.find((c) => c.startsWith('kg_session='));
    assert.ok(sessionCookieHeader, 'Session cookie must be issued');
    assert.match(sessionCookieHeader, /HttpOnly/i);
    assert.match(sessionCookieHeader, /SameSite=Strict/i);

    const loginBody = await loginRes.json();
    const activeCsrf = loginBody.csrfToken;
    cookieJar = mergeCookies(cookieJar, setCookies);

    // 3. Add CGPA entry and confirm public folio updates
    const cgpaRes = await fetch(`${ctx.baseUrl}/api/admin/cgpa`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        semesterLabel: 'Semester IV',
        sgpa: 9.42,
        cgpa: 9.18,
        credits: 22,
        recordedDate: 'Nov 2026',
        notes: 'Verified transcript',
      }),
    });
    assert.equal(cgpaRes.status, 201);

    const pubAfterCgpa = await (
      await fetch(`${ctx.baseUrl}/data/portfolio.json`)
    ).json();
    assert.equal(pubAfterCgpa.profile.current_cgpa, 9.18);
    assert.equal(pubAfterCgpa.cgpaHistory.length, 1);

    // 4. Reject spoofed PDF upload containing HTML/script instead of %PDF- magic bytes
    const badForm = new FormData();
    badForm.append('title', 'Spoofed Cert');
    badForm.append('kind', 'certificate');
    badForm.append('issuer', 'Test');
    badForm.append('issuedDate', 'Nov 2026');
    badForm.append(
      'file',
      new Blob(['<script>alert(1)</script>'], { type: 'application/pdf' }),
      'evil.pdf'
    );

    const badUploadRes = await fetch(`${ctx.baseUrl}/api/admin/certificates`, {
      method: 'POST',
      headers: {
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: badForm,
    });
    assert.equal(badUploadRes.status, 400);

    // 5. Accept valid PDF upload and serve safely with sandbox CSP + nosniff
    const goodForm = new FormData();
    goodForm.append('title', 'AWS Cloud Practitioner');
    goodForm.append('kind', 'badge');
    goodForm.append('issuer', 'AWS');
    goodForm.append('issuedDate', 'Nov 2026');
    goodForm.append('credentialId', 'AWS-12345');
    goodForm.append('credentialUrl', 'https://aws.amazon.com/verification');
    goodForm.append(
      'file',
      new Blob(['%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'], {
        type: 'application/pdf',
      }),
      '../../traversal-attempt.pdf'
    );

    const goodUploadRes = await fetch(`${ctx.baseUrl}/api/admin/certificates`, {
      method: 'POST',
      headers: {
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: goodForm,
    });
    assert.equal(goodUploadRes.status, 201);
    const uploadJson = await goodUploadRes.json();
    assert.match(uploadJson.fileName, /^[a-f0-9-]{36}\.pdf$/);

    const mediaRes = await fetch(
      `${ctx.baseUrl}/media/certificates/${uploadJson.fileName}`
    );
    assert.equal(mediaRes.status, 200);
    assert.equal(mediaRes.headers.get('content-type'), 'application/pdf');
    assert.equal(mediaRes.headers.get('x-content-type-options'), 'nosniff');
    assert.match(mediaRes.headers.get('content-security-policy') || '', /sandbox/);

    // 6. Path traversal blocked
    const traversalRes = await fetch(
      `${ctx.baseUrl}/media/certificates/..%2F..%2F.env`
    );
    assert.ok(traversalRes.status === 400 || traversalRes.status === 404);
  } finally {
    await ctx.close();
  }
});

test('Account lockout after 5 failed attempts and secure password reset flow', async () => {
  const ctx = await createTestServer(false);
  try {
    const csrfRes = await fetch(`${ctx.baseUrl}/api/auth/csrf`);
    const { csrfToken } = await csrfRes.json();
    const cookieJar = mergeCookies('', csrfRes.headers.getSetCookie());

    for (let i = 0; i < 4; i++) {
      const failRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          Cookie: cookieJar,
        },
        body: JSON.stringify({
          email: 'karthikeyaganugula07@gmail.com',
          password: 'WrongPassword!123',
        }),
      });
      assert.equal(failRes.status, 401);
    }

    // 5th failure locks account
    const fifthRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'WrongPassword!123',
      }),
    });
    assert.equal(fifthRes.status, 429);

    // Even valid password is blocked while locked
    const lockedLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
      }),
    });
    assert.equal(lockedLogin.status, 429);

    // Insert a reset token directly into DB to verify reset-confirm clears lockout & rotates password
    const rawReset = 'reset-token-cryptographically-random-32b';
    await ctx.db.execute(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES (?, ?, ?)`,
      [
        ctx.adminId,
        sha256Hex(rawReset),
        new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      ]
    );

    const confirmRes = await fetch(`${ctx.baseUrl}/api/auth/reset-confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        token: rawReset,
        newPassword: 'RotatedNew!2026#Password',
      }),
    });
    assert.equal(confirmRes.status, 200);

    // Login succeeds with rotated password
    const postResetLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'RotatedNew!2026#Password',
      }),
    });
    assert.equal(postResetLogin.status, 200);
  } finally {
    await ctx.close();
  }
});

test('Frontend customization API enforces auth, validates hex colors/URLs, persists, and resets', async () => {
  const ctx = await createTestServer(false);
  try {
    // 1. Unauthenticated access rejected
    const unauthPut = await fetch(`${ctx.baseUrl}/api/admin/customization`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ primaryBg: '#141C2B' }),
    });
    assert.equal(unauthPut.status, 401);

    // 2. Authenticate
    const csrfRes = await fetch(`${ctx.baseUrl}/api/auth/csrf`);
    const { csrfToken } = await csrfRes.json();
    let cookieJar = mergeCookies('', csrfRes.headers.getSetCookie());

    const loginRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    const activeCsrf = loginBody.csrfToken;
    cookieJar = mergeCookies(cookieJar, loginRes.headers.getSetCookie());

    const overviewRes = await fetch(`${ctx.baseUrl}/api/admin/overview`, {
      headers: { Cookie: cookieJar },
    });
    const overview = await overviewRes.json();
    assert.equal(overview.customization.primaryBg, '#380B12');

    // 3. Reject invalid hex color / CSS injection
    const badColorRes = await fetch(`${ctx.baseUrl}/api/admin/customization`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        ...overview.customization,
        primaryBg: '#380B12; background: url(https://evil.example)',
      }),
    });
    assert.equal(badColorRes.status, 400);

    // 4. Reject javascript: URL
    const badUrlRes = await fetch(`${ctx.baseUrl}/api/admin/customization`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        ...overview.customization,
        githubUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(badUrlRes.status, 400);

    // 5. Save valid customization and verify public folio updates
    const updatedPayload = {
      ...overview.customization,
      primaryBg: '#141C2B',
      secondaryBg: '#EFE9DD',
      heroTitleLine1: 'CUSTOM',
      heroTitleLine2: 'FOLIO',
    };
    const saveRes = await fetch(`${ctx.baseUrl}/api/admin/customization`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify(updatedPayload),
    });
    assert.equal(saveRes.status, 200);

    const pubAfter = await (
      await fetch(`${ctx.baseUrl}/data/portfolio.json`)
    ).json();
    assert.equal(pubAfter.customization.primaryBg, '#141C2B');
    assert.equal(pubAfter.customization.heroTitleLine1, 'CUSTOM');

    // 6. Reset restores Velvet Maroon defaults
    const resetRes = await fetch(`${ctx.baseUrl}/api/admin/customization/reset`, {
      method: 'POST',
      headers: {
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
    });
    assert.equal(resetRes.status, 200);
    const pubReset = await (
      await fetch(`${ctx.baseUrl}/data/portfolio.json`)
    ).json();
    assert.equal(pubReset.customization.primaryBg, '#380B12');
    assert.equal(pubReset.customization.heroTitleLine1, 'AI / CV');
  } finally {
    await ctx.close();
  }
});

function computeTotpNow(secret) {
  const key = base32Decode(secret);
  const step = Math.floor(Date.now() / 1000 / 30);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, '0');
}

test('TOTP MFA enforcement, RBAC/IDOR isolation, readiness probe, and tamper-evident audit chain', async () => {
  const ctx = await createTestServer(false);
  try {
    const readyRes = await fetch(`${ctx.baseUrl}/readyz`);
    assert.equal(readyRes.status, 200);

    // Log in as primary admin
    const csrfRes = await fetch(`${ctx.baseUrl}/api/auth/csrf`);
    const { csrfToken } = await csrfRes.json();
    let cookieJar = mergeCookies('', csrfRes.headers.getSetCookie());

    const loginRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    const activeCsrf = loginBody.csrfToken;
    cookieJar = mergeCookies(cookieJar, loginRes.headers.getSetCookie());

    // 1. Setup & Enable TOTP MFA
    const setupRes = await fetch(`${ctx.baseUrl}/api/auth/mfa/setup`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
    });
    assert.equal(setupRes.status, 200);
    const { secret, otpauthUri } = await setupRes.json();
    assert.ok(secret.length >= 16);
    assert.match(otpauthUri, /^otpauth:\/\/totp\//);

    const code = computeTotpNow(secret);
    const enableRes = await fetch(`${ctx.baseUrl}/api/auth/mfa/enable`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({ code }),
    });
    assert.equal(enableRes.status, 200);

    // 2. Subsequent login requires MFA
    const noMfaLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
      }),
    });
    const noMfaBody = await noMfaLogin.json();
    assert.equal(noMfaBody.mfaRequired, true);
    assert.equal(noMfaBody.authenticated, false);

    // Wrong MFA code rejected
    const badMfaLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
        totpCode: '000000',
      }),
    });
    if (code !== '000000') {
      assert.equal(badMfaLogin.status, 401);
    }

    // Valid MFA code succeeds
    const validMfaLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
        totpCode: computeTotpNow(secret),
      }),
    });
    assert.equal(validMfaLogin.status, 200);
    const mfaBody = await validMfaLogin.json();
    assert.equal(mfaBody.authenticated, true);

    // 3. RBAC: viewer user gets 403 on /api/admin/*
    const viewerHash = hashPassword('ViewerPass!2026#Test');
    await ctx.db.execute(
      "INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'viewer')",
      ['viewer@example.com', viewerHash]
    );

    const viewerCsrfRes = await fetch(`${ctx.baseUrl}/api/auth/csrf`);
    const viewerCsrfData = await viewerCsrfRes.json();
    const viewerInitJar = mergeCookies('', viewerCsrfRes.headers.getSetCookie());

    const viewerLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': viewerCsrfData.csrfToken,
        Cookie: viewerInitJar,
      },
      body: JSON.stringify({
        email: 'viewer@example.com',
        password: 'ViewerPass!2026#Test',
      }),
    });
    assert.equal(viewerLogin.status, 200);
    const viewerCookies = mergeCookies(viewerInitJar, viewerLogin.headers.getSetCookie());
    const viewerAdminRes = await fetch(`${ctx.baseUrl}/api/admin/overview`, {
      headers: { Cookie: viewerCookies },
    });
    assert.equal(viewerAdminRes.status, 403);

    // 4. Tamper-evident audit chain verification & tamper detection
    const mfaSessionCookies = mergeCookies(cookieJar, validMfaLogin.headers.getSetCookie());
    const exportRes = await fetch(`${ctx.baseUrl}/api/admin/audit-logs/export`, {
      headers: { Cookie: mfaSessionCookies },
    });
    assert.equal(exportRes.status, 200);
    const exportBody = await exportRes.json();
    assert.equal(exportBody.chainValid, true);
    assert.ok(exportBody.checkedEntries >= 3);

    // Tamper with an audit log row and verify detection
    await ctx.db.execute(
      "UPDATE audit_logs SET action = 'tampered_action' WHERE id = 1"
    );
    const chainAfterTamper = await verifyAuditChain(ctx.db);
    assert.equal(chainAfterTamper.valid, false);
  } finally {
    await ctx.close();
  }
});

test('Existing certificates can be edited: attach missing PDF, preserve file, replace with PNG, and remove attachment', async () => {
  const ctx = await createTestServer(false);
  try {
    const csrfRes = await fetch(`${ctx.baseUrl}/api/auth/csrf`);
    const { csrfToken } = await csrfRes.json();
    let cookieJar = mergeCookies('', csrfRes.headers.getSetCookie());

    const loginRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
      }),
    });
    assert.equal(loginRes.status, 200);
    const { csrfToken: activeCsrf } = await loginRes.json();
    cookieJar = mergeCookies(cookieJar, loginRes.headers.getSetCookie());

    // 1. Create certificate without an attachment
    const createForm = new FormData();
    createForm.append('title', 'Initial Cert Without File');
    createForm.append('kind', 'certificate');
    createForm.append('issuer', 'Coursera');
    createForm.append('issuedDate', 'Oct 2026');
    const createRes = await fetch(`${ctx.baseUrl}/api/admin/certificates`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      body: createForm,
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.fileName, null);

    // 2. Attach a PDF via PATCH
    const attachPdfForm = new FormData();
    attachPdfForm.append('title', 'Updated Cert With PDF');
    attachPdfForm.append('kind', 'certificate');
    attachPdfForm.append('issuer', 'Coursera');
    attachPdfForm.append('issuedDate', 'Nov 2026');
    attachPdfForm.append(
      'file',
      new Blob(['%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'], {
        type: 'application/pdf',
      }),
      'first.pdf'
    );
    const attachRes = await fetch(
      `${ctx.baseUrl}/api/admin/certificates/${created.id}`,
      {
        method: 'PATCH',
        headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
        body: attachPdfForm,
      }
    );
    assert.equal(attachRes.status, 200);
    const attached = await attachRes.json();
    assert.match(attached.fileName, /^[a-f0-9-]{36}\.pdf$/);

    const pdfMedia = await fetch(
      `${ctx.baseUrl}/media/certificates/${attached.fileName}`
    );
    assert.equal(pdfMedia.status, 200);

    // 3. Edit metadata only without uploading a new file -> preserves existing PDF
    const metaOnlyForm = new FormData();
    metaOnlyForm.append('title', 'Metadata Edited Only');
    metaOnlyForm.append('kind', 'badge');
    metaOnlyForm.append('issuer', 'IBM');
    metaOnlyForm.append('issuedDate', 'Dec 2026');
    const metaRes = await fetch(
      `${ctx.baseUrl}/api/admin/certificates/${created.id}`,
      {
        method: 'PATCH',
        headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
        body: metaOnlyForm,
      }
    );
    assert.equal(metaRes.status, 200);
    const metaJson = await metaRes.json();
    assert.equal(metaJson.fileName, attached.fileName);

    // 4. Replace PDF with a PNG image -> old PDF removed, new PNG served
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00,
    ]);
    const replaceForm = new FormData();
    replaceForm.append('title', 'Replaced With Badge PNG');
    replaceForm.append('kind', 'badge');
    replaceForm.append('issuer', 'IBM');
    replaceForm.append('issuedDate', 'Dec 2026');
    replaceForm.append(
      'file',
      new Blob([pngBytes], { type: 'image/png' }),
      'badge.png'
    );
    const replaceRes = await fetch(
      `${ctx.baseUrl}/api/admin/certificates/${created.id}`,
      {
        method: 'PATCH',
        headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
        body: replaceForm,
      }
    );
    assert.equal(replaceRes.status, 200);
    const replaced = await replaceRes.json();
    assert.match(replaced.fileName, /^[a-f0-9-]{36}\.png$/);

    const oldPdfAfterReplace = await fetch(
      `${ctx.baseUrl}/media/certificates/${attached.fileName}`
    );
    assert.equal(oldPdfAfterReplace.status, 404);
    const newPngMedia = await fetch(
      `${ctx.baseUrl}/media/certificates/${replaced.fileName}`
    );
    assert.equal(newPngMedia.status, 200);
    assert.equal(newPngMedia.headers.get('content-type'), 'image/png');

    // 5. Remove existing attachment explicitly via removeFile=true
    const removeForm = new FormData();
    removeForm.append('title', 'Attachment Removed');
    removeForm.append('kind', 'badge');
    removeForm.append('issuer', 'IBM');
    removeForm.append('issuedDate', 'Dec 2026');
    removeForm.append('removeFile', 'true');
    const removeRes = await fetch(
      `${ctx.baseUrl}/api/admin/certificates/${created.id}`,
      {
        method: 'PATCH',
        headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
        body: removeForm,
      }
    );
    assert.equal(removeRes.status, 200);
    const removed = await removeRes.json();
    assert.equal(removed.fileName, null);

    const pngAfterRemove = await fetch(
      `${ctx.baseUrl}/media/certificates/${replaced.fileName}`
    );
    assert.equal(pngAfterRemove.status, 404);
  } finally {
    await ctx.close();
  }
});

test('Projects media editing, certificate issuer logos, and site asset uploads', async () => {
  const ctx = await createTestServer(false);
  try {
    const csrfRes = await fetch(`${ctx.baseUrl}/api/auth/csrf`);
    const { csrfToken } = await csrfRes.json();
    let cookieJar = mergeCookies('', csrfRes.headers.getSetCookie());

    const loginRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
      }),
    });
    assert.equal(loginRes.status, 200);
    const { csrfToken: activeCsrf } = await loginRes.json();
    cookieJar = mergeCookies(cookieJar, loginRes.headers.getSetCookie());

    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00,
    ]);
    const pdfBlob = new Blob(['%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'], {
      type: 'application/pdf',
    });

    // 1. Add project with screenshot PNG
    const projForm = new FormData();
    projForm.append('title', 'MailGuard Visual');
    projForm.append('period', 'Nov 2026');
    projForm.append('category', 'Security');
    projForm.append('metric', '99.2% F1');
    projForm.append('stack', 'React, Python, TypeScript');
    projForm.append('repoUrl', 'https://github.com/KarthikIsCodingNow/MailGuard');
    projForm.append('summary', 'Email security analyzer with live inspection dashboard.');
    projForm.append('image', new Blob([pngBytes], { type: 'image/png' }), 'mailguard.png');

    const projCreateRes = await fetch(`${ctx.baseUrl}/api/admin/projects`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      body: projForm,
    });
    assert.equal(projCreateRes.status, 201);
    const projCreated = await projCreateRes.json();
    assert.match(projCreated.imageName, /^[a-f0-9-]{36}\.png$/);

    const projImgRes = await fetch(
      `${ctx.baseUrl}/media/projects/${projCreated.imageName}`
    );
    assert.equal(projImgRes.status, 200);
    assert.equal(projImgRes.headers.get('content-type'), 'image/png');

    // 2. Remove project image via PATCH removeImage=true
    const projEditForm = new FormData();
    projEditForm.append('title', 'MailGuard Visual Updated');
    projEditForm.append('period', 'Dec 2026');
    projEditForm.append('category', 'Security');
    projEditForm.append('metric', '99.5% F1');
    projEditForm.append('stack', 'React, TypeScript');
    projEditForm.append('repoUrl', 'https://github.com/KarthikIsCodingNow/MailGuard');
    projEditForm.append('summary', 'Updated dashboard summary text here.');
    projEditForm.append('removeImage', 'true');
    const projEditRes = await fetch(
      `${ctx.baseUrl}/api/admin/projects/${projCreated.id}`,
      {
        method: 'PATCH',
        headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
        body: projEditForm,
      }
    );
    assert.equal(projEditRes.status, 200);
    const projEdited = await projEditRes.json();
    assert.equal(projEdited.imageName, null);

    // 3. Certificate with both credential PDF and small issuer logo
    const certBothForm = new FormData();
    certBothForm.append('title', 'Cloud Architecture Cert');
    certBothForm.append('kind', 'certificate');
    certBothForm.append('issuer', 'Google Cloud');
    certBothForm.append('issuedDate', 'Dec 2026');
    certBothForm.append('credentialUrl', 'https://cloud.google.com/verify');
    certBothForm.append('file', pdfBlob, 'cert.pdf');
    certBothForm.append('logo', new Blob([pngBytes], { type: 'image/png' }), 'gcp.png');

    const certBothRes = await fetch(`${ctx.baseUrl}/api/admin/certificates`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      body: certBothForm,
    });
    assert.equal(certBothRes.status, 201);
    const certBoth = await certBothRes.json();
    assert.match(certBoth.fileName, /^[a-f0-9-]{36}\.pdf$/);
    assert.match(certBoth.logoName, /^[a-f0-9-]{36}\.png$/);

    const logoRes = await fetch(
      `${ctx.baseUrl}/media/logos/${certBoth.logoName}`
    );
    assert.equal(logoRes.status, 200);
    assert.equal(logoRes.headers.get('content-type'), 'image/png');

    // 4. Site asset uploads (portrait PNG allowed, PDF rejected as portrait, resume PDF allowed)
    const badPortraitForm = new FormData();
    badPortraitForm.append('kind', 'portrait');
    badPortraitForm.append('file', pdfBlob, 'not-an-image.pdf');
    const badPortraitRes = await fetch(`${ctx.baseUrl}/api/admin/site-asset`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      body: badPortraitForm,
    });
    assert.equal(badPortraitRes.status, 400);

    const portraitForm = new FormData();
    portraitForm.append('kind', 'portrait');
    portraitForm.append('file', new Blob([pngBytes], { type: 'image/png' }), 'me.png');
    const portraitRes = await fetch(`${ctx.baseUrl}/api/admin/site-asset`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      body: portraitForm,
    });
    assert.equal(portraitRes.status, 201);
    const portraitJson = await portraitRes.json();
    assert.match(portraitJson.url, /^\/media\/site\/[a-f0-9-]{36}\.png$/);

    const resumeForm = new FormData();
    resumeForm.append('kind', 'resume');
    resumeForm.append('file', pdfBlob, 'resume.pdf');
    const resumeRes = await fetch(`${ctx.baseUrl}/api/admin/site-asset`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      body: resumeForm,
    });
    assert.equal(resumeRes.status, 201);
    const resumeJson = await resumeRes.json();
    assert.match(resumeJson.url, /^\/media\/site\/[a-f0-9-]{36}\.pdf$/);

    const servedPortrait = await fetch(`${ctx.baseUrl}${portraitJson.url}`);
    assert.equal(servedPortrait.status, 200);
    const servedResume = await fetch(`${ctx.baseUrl}${resumeJson.url}`);
    assert.equal(servedResume.status, 200);
    assert.equal(servedResume.headers.get('content-type'), 'application/pdf');

    // 5. Cutout .png actually encoded as WebP (e.g. online background remover) + image/x-png MIME passes via magic-byte normalization
    const webpHeader = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const webpAsPngForm = new FormData();
    webpAsPngForm.append('kind', 'portrait');
    webpAsPngForm.append(
      'file',
      new Blob([webpHeader], { type: 'image/x-png' }),
      'cutout.png'
    );
    const webpAsPngRes = await fetch(`${ctx.baseUrl}/api/admin/site-asset`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      body: webpAsPngForm,
    });
    assert.equal(webpAsPngRes.status, 201);
    const webpAsPngJson = await webpAsPngRes.json();
    assert.match(webpAsPngJson.url, /^\/media\/site\/[a-f0-9-]{36}\.webp$/);

    // 6. Reorder certificates & projects persists to public /data/portfolio.json
    const pubBeforeOrder = await (await fetch(`${ctx.baseUrl}/data/portfolio.json`)).json();
    const origCertIds = pubBeforeOrder.certificates.map((c) => c.id);
    assert.ok(origCertIds.length >= 2);
    const reversedCertIds = [...origCertIds].reverse();

    const reorderCertRes = await fetch(`${ctx.baseUrl}/api/admin/certificates/reorder`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({ orderedIds: reversedCertIds }),
    });
    assert.equal(reorderCertRes.status, 200);

    const origProjIds = pubBeforeOrder.projects.map((p) => p.id);
    assert.ok(origProjIds.length >= 2);
    const reversedProjIds = [...origProjIds].reverse();

    const reorderProjRes = await fetch(`${ctx.baseUrl}/api/admin/projects/reorder`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({ orderedIds: reversedProjIds }),
    });
    assert.equal(reorderProjRes.status, 200);

    const pubAfterOrder = await (await fetch(`${ctx.baseUrl}/data/portfolio.json`)).json();
    assert.deepEqual(
      pubAfterOrder.certificates.map((c) => c.id),
      reversedCertIds
    );
    assert.deepEqual(
      pubAfterOrder.projects.map((p) => p.id),
      reversedProjIds
    );

    // 7. Hero title sprite asset saves to customization and replaces prior sprite on update
    const spriteForm1 = new FormData();
    spriteForm1.append('kind', 'titleSprite');
    spriteForm1.append('file', new Blob([pngBytes], { type: 'image/png' }), 'title-1.png');
    const spriteRes1 = await fetch(`${ctx.baseUrl}/api/admin/site-asset`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      body: spriteForm1,
    });
    assert.equal(spriteRes1.status, 201);
    const spriteJson1 = await spriteRes1.json();
    assert.match(spriteJson1.url, /^\/media\/site\/[a-f0-9-]{36}\.png$/);

    const saveCustRes1 = await fetch(`${ctx.baseUrl}/api/admin/customization`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        ...pubAfterOrder.customization,
        heroTitleSpriteUrl: spriteJson1.url,
      }),
    });
    assert.equal(saveCustRes1.status, 200);
    assert.equal((await fetch(`${ctx.baseUrl}${spriteJson1.url}`)).status, 200);

    // Upload replacement title sprite and publish again -> prior sprite should be purged (404)
    const spriteForm2 = new FormData();
    spriteForm2.append('kind', 'titleSprite');
    spriteForm2.append('file', new Blob([pngBytes], { type: 'image/png' }), 'title-2.png');
    const spriteRes2 = await fetch(`${ctx.baseUrl}/api/admin/site-asset`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      body: spriteForm2,
    });
    assert.equal(spriteRes2.status, 201);
    const spriteJson2 = await spriteRes2.json();

    const saveCustRes2 = await fetch(`${ctx.baseUrl}/api/admin/customization`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        ...pubAfterOrder.customization,
        heroTitleLine1: 'KARTHIKEYA',
        heroTitleLine2: 'GANUGULA',
        heroTitleSpriteUrl: spriteJson2.url,
      }),
    });
    assert.equal(saveCustRes2.status, 200);
    assert.equal((await fetch(`${ctx.baseUrl}${spriteJson1.url}`)).status, 404);
    assert.equal((await fetch(`${ctx.baseUrl}${spriteJson2.url}`)).status, 200);

    // 8. Resume Maker generates monochrome + blue-heading LaTeX on demand & prunes > 2 versions
    const initialResumes = await (
      await fetch(`${ctx.baseUrl}/api/admin/resume-snapshots`, {
        headers: { Cookie: cookieJar },
      })
    ).json();
    assert.equal(initialResumes.snapshots.length, 0);

    for (let i = 0; i < 3; i++) {
      const genRes = await fetch(`${ctx.baseUrl}/api/admin/resume-snapshots/generate`, {
        method: 'POST',
        headers: { 'X-CSRF-Token': activeCsrf, Cookie: cookieJar },
      });
      assert.equal(genRes.status, 201);
    }

    const storedAfterThree = await (
      await fetch(`${ctx.baseUrl}/api/admin/resume-snapshots`, {
        headers: { Cookie: cookieJar },
      })
    ).json();
    assert.equal(storedAfterThree.snapshots.length, 2);
    const dbRowCount = await ctx.db.queryOne('SELECT COUNT(*) AS cnt FROM resume_snapshots');
    assert.equal(Number(dbRowCount.cnt), 2);
    assert.match(storedAfterThree.snapshots[0].latex_source, /\\definecolor\{headingblue\}/);
    assert.match(storedAfterThree.snapshots[0].latex_source, /Generated on /);
    assert.ok(storedAfterThree.snapshots[0].id > storedAfterThree.snapshots[1].id);

    // 9. Public resume link stays private until explicitly published
    assert.equal((await fetch(`${ctx.baseUrl}/resume.tex`)).status, 404);
    const portfolioBeforePublish = await (await fetch(`${ctx.baseUrl}/data/portfolio.json`)).json();
    assert.equal(portfolioBeforePublish.publicResume, null);

    const publishRes = await fetch(
      `${ctx.baseUrl}/api/admin/resume-snapshots/${storedAfterThree.snapshots[0].id}/publish`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': activeCsrf,
          Cookie: cookieJar,
        },
        body: JSON.stringify({ isPublic: true }),
      }
    );
    assert.equal(publishRes.status, 200);

    const texRes = await fetch(`${ctx.baseUrl}/resume.tex`);
    assert.equal(texRes.status, 200);
    const texText = await texRes.text();
    assert.match(texText, /\\documentclass\[10\.5pt,letterpaper\]\{article\}/);

    const portfolioAfterPublish = await (await fetch(`${ctx.baseUrl}/data/portfolio.json`)).json();
    assert.equal(portfolioAfterPublish.publicResume.id, storedAfterThree.snapshots[0].id);

    const unpublishRes = await fetch(
      `${ctx.baseUrl}/api/admin/resume-snapshots/${storedAfterThree.snapshots[0].id}/publish`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': activeCsrf,
          Cookie: cookieJar,
        },
        body: JSON.stringify({ isPublic: false }),
      }
    );
    assert.equal(unpublishRes.status, 200);
    assert.equal((await fetch(`${ctx.baseUrl}/resume.tex`)).status, 404);
  } finally {
    await ctx.close();
  }
});

test('PostgreSQL placeholder converter ignores ? inside single-quoted literals', async () => {
  const { convertPlaceholdersToPg } = await import('../dist-server/db/client.js');
  const pgSql = convertPlaceholdersToPg(
    "SELECT * FROM t WHERE note = 'why?' AND a = ? AND b = ?"
  );
  assert.equal(pgSql, "SELECT * FROM t WHERE note = 'why?' AND a = $1 AND b = $2");
});

test('Portfolio version switcher, V1/V2 customization isolation, and V2 snake_case profile patch', async () => {
  const ctx = await createTestServer(false);
  try {
    // 1. Unauthenticated version toggle is blocked
    const unauthVerRes = await fetch(`${ctx.baseUrl}/api/admin/version`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activeVersion: 'v2' }),
    });
    assert.equal(unauthVerRes.status, 401);

    // 2. Public feed initially defaults to v1 with both V1 and V2 configs present
    const initFeed = await (await fetch(`${ctx.baseUrl}/data/portfolio.json`)).json();
    assert.equal(initFeed.activeVersion, 'v1');
    assert.equal(initFeed.customization.primaryBg, '#380B12');
    assert.equal(initFeed.customizationV2.themePreset, 'studio-gallery');

    // 3. Authenticate admin
    const csrfRes = await fetch(`${ctx.baseUrl}/api/auth/csrf`);
    const { csrfToken } = await csrfRes.json();
    let cookieJar = mergeCookies('', csrfRes.headers.getSetCookie());

    const loginRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        email: 'karthikeyaganugula07@gmail.com',
        password: 'StrongPass!2026#Test',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    const activeCsrf = loginBody.csrfToken;
    cookieJar = mergeCookies(cookieJar, loginRes.headers.getSetCookie());

    // 4. Missing CSRF rejected on version switch
    const noCsrfVer = await fetch(`${ctx.baseUrl}/api/admin/version`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieJar,
      },
      body: JSON.stringify({ activeVersion: 'v2' }),
    });
    assert.equal(noCsrfVer.status, 403);

    // 5. Switch live version to v2 and verify public feed + overview
    const switchV2 = await fetch(`${ctx.baseUrl}/api/admin/version`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({ activeVersion: 'v2' }),
    });
    assert.equal(switchV2.status, 200);
    assert.equal((await switchV2.json()).activeVersion, 'v2');

    const v2Feed = await (await fetch(`${ctx.baseUrl}/data/portfolio.json`)).json();
    assert.equal(v2Feed.activeVersion, 'v2');

    // 6. Save V2 customization and verify V1 customization remains untouched
    const updatedV2Config = {
      ...initFeed.customizationV2,
      themePreset: 'nocturne-dark',
      colors: {
        ...initFeed.customizationV2.colors,
        bgColor: '#161616',
        surfaceColor: '#1c1c1c',
      },
    };
    const saveV2Res = await fetch(`${ctx.baseUrl}/api/admin/v2/customization`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify(updatedV2Config),
    });
    assert.equal(saveV2Res.status, 200);

    const afterV2SaveFeed = await (await fetch(`${ctx.baseUrl}/data/portfolio.json`)).json();
    assert.equal(afterV2SaveFeed.customization.primaryBg, '#380B12');
    assert.equal(afterV2SaveFeed.customizationV2.themePreset, 'nocturne-dark');

    // 7. V2 snake_case partial profile update works without clobbering other fields
    const snakeProfileRes = await fetch(`${ctx.baseUrl}/api/admin/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({
        current_cgpa: 9.42,
        availability_status: 'Updated via V2 Admin',
      }),
    });
    assert.equal(snakeProfileRes.status, 200);

    const afterProfileFeed = await (await fetch(`${ctx.baseUrl}/data/portfolio.json`)).json();
    assert.equal(afterProfileFeed.profile.current_cgpa, 9.42);
    assert.equal(afterProfileFeed.profile.availability_status, 'Updated via V2 Admin');

    // 8. Reset V2 customization & switch back to v1
    const resetV2Res = await fetch(`${ctx.baseUrl}/api/admin/v2/customization/reset`, {
      method: 'POST',
      headers: {
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
    });
    assert.equal(resetV2Res.status, 200);

    const switchV1 = await fetch(`${ctx.baseUrl}/api/admin/version`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': activeCsrf,
        Cookie: cookieJar,
      },
      body: JSON.stringify({ activeVersion: 'v1' }),
    });
    assert.equal(switchV1.status, 200);

    const finalFeed = await (await fetch(`${ctx.baseUrl}/data/portfolio.json`)).json();
    assert.equal(finalFeed.activeVersion, 'v1');
    assert.equal(finalFeed.customizationV2.themePreset, 'studio-gallery');
    assert.equal(finalFeed.customization.primaryBg, '#380B12');
  } finally {
    await ctx.close();
  }
});
