import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { loadConfig } from '../server/config.js';
import { initDatabase } from '../server/db/database.js';
import { seedPortfolioIfEmpty } from '../server/db/seed.js';
import { hashPassword } from '../server/utils/crypto.js';
import { strongPasswordSchema } from '../server/utils/validation.js';

async function main() {
  const config = loadConfig();
  const db = await initDatabase({
    databaseUrl: config.databaseUrl,
    databasePath: config.databasePath,
    uploadDir: config.uploadDir,
  });

  let email = (
    process.env.ADMIN_EMAIL || 'karthikeyaganugula07@gmail.com'
  )
    .trim()
    .toLowerCase();
  let password = process.env.ADMIN_INITIAL_PASSWORD || '';

  if (!password) {
    const rl = readline.createInterface({ input, output });
    const enteredEmail = await rl.question(`Admin email [${email}]: `);
    if (enteredEmail.trim()) {
      email = enteredEmail.trim().toLowerCase();
    }
    password = await rl.question(
      'New admin password (>= 12 chars, upper, lower, digit, symbol): '
    );
    rl.close();
  }

  const parsed = strongPasswordSchema.safeParse(password);
  if (!parsed.success) {
    console.error(
      `Password rejected: ${parsed.error.issues[0]?.message || 'Weak password'}`
    );
    process.exit(1);
  }

  const passwordHash = hashPassword(parsed.data);
  const nowIso = new Date().toISOString();
  const existing = await db.queryOne<{ id: number }>(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  let userId: number;
  if (existing) {
    await db.execute(
      `UPDATE users
       SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL, updated_at = ?
       WHERE id = ?`,
      [passwordHash, nowIso, existing.id]
    );
    userId = existing.id;
    console.log('Admin credentials rotated successfully.');
  } else {
    const priorUsers = await db.queryOne<{ count: number | string }>(
      'SELECT COUNT(*) AS count FROM users'
    );
    userId = await db.insertReturningId(
      "INSERT INTO users (email, password_hash, role, created_at, updated_at) VALUES (?, ?, 'admin', ?, ?)",
      [email, passwordHash, nowIso, nowIso]
    );
    if (Number(priorUsers?.count || 0) === 0 && userId !== 1) {
      await db.execute(
        'UPDATE portfolio_profile SET owner_id = ? WHERE owner_id = 1',
        [userId]
      );
      await db.execute(
        'UPDATE cgpa_history SET owner_id = ? WHERE owner_id = 1',
        [userId]
      );
      await db.execute(
        'UPDATE certificates SET owner_id = ? WHERE owner_id = 1',
        [userId]
      );
      await db.execute(
        'UPDATE projects SET owner_id = ? WHERE owner_id = 1',
        [userId]
      );
      await db.execute(
        'UPDATE site_customization SET owner_id = ? WHERE owner_id = 1',
        [userId]
      );
    }
    console.log('Admin account created successfully.');
  }

  await seedPortfolioIfEmpty(db, userId);
  await db.close();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : 'Bootstrap failed');
  process.exit(1);
});
