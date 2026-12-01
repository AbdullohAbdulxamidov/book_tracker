const pool = require('./db');

// Brute-force himoyasi: 3 ta ketma-ket xato urinish => 1 soatlik blok.
// Holat faqat serverda (PostgreSQL) saqlanadi va (email, IP) juftligi bo'yicha kuzatiladi.
const MAX_FAILED_ATTEMPTS = 3;
const LOCK_MINUTES = 60;

let tableReady = null;

// Jadvalni bir marta yaratadi (migratsiyani qo'lda ishga tushirish shart emas)
function ensureTable() {
  if (!tableReady) {
    tableReady = pool.query(`
      CREATE TABLE IF NOT EXISTS login_attempts (
        email VARCHAR(254) NOT NULL,
        ip_address VARCHAR(64) NOT NULL,
        failed_count INT NOT NULL DEFAULT 0,
        locked_until TIMESTAMPTZ,
        last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (email, ip_address)
      )
    `).catch((err) => {
      tableReady = null; // keyingi so'rovda qayta urinish
      throw err;
    });
  }
  return tableReady;
}

/**
 * Parol tekshirilishidan OLDIN urinishni atomar tarzda "band qiladi".
 * Qator FOR UPDATE bilan qulflanadi, shuning uchun parallel so'rovlar ham limitni chetlab o'ta olmaydi.
 *
 * @returns {{ blocked: true, minutesLeft: number } | { blocked: false, attemptNumber: number, attemptsRemaining: number }}
 */
async function reserveLoginAttempt(email, ip) {
  await ensureTable();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO login_attempts (email, ip_address) VALUES ($1, $2)
       ON CONFLICT (email, ip_address) DO NOTHING`,
      [email, ip]
    );

    const { rows } = await client.query(
      `SELECT failed_count,
              locked_until IS NOT NULL AS had_lock,
              COALESCE(locked_until > NOW(), FALSE) AS is_locked,
              GREATEST(1, CEIL(EXTRACT(EPOCH FROM (locked_until - NOW())) / 60))::int AS minutes_left
         FROM login_attempts
        WHERE email = $1 AND ip_address = $2
        FOR UPDATE`,
      [email, ip]
    );
    const row = rows[0];

    // Blok hali amal qilmoqda: to'g'ri parol bo'lsa ham rad etiladi
    if (row.is_locked) {
      await client.query('COMMIT');
      return { blocked: true, minutesLeft: row.minutes_left };
    }

    // Avvalgi blok muddati tugagan bo'lsa, hisob yangi tsikl uchun 1 dan boshlanadi
    const attemptNumber = row.had_lock ? 1 : row.failed_count + 1;
    const lockNow = attemptNumber >= MAX_FAILED_ATTEMPTS;

    await client.query(
      `UPDATE login_attempts
          SET failed_count = $3,
              locked_until = CASE WHEN $4::boolean THEN NOW() + make_interval(mins => $5::int) ELSE NULL END,
              last_attempt_at = NOW()
        WHERE email = $1 AND ip_address = $2`,
      [email, ip, attemptNumber, lockNow, LOCK_MINUTES]
    );
    await client.query('COMMIT');

    return {
      blocked: false,
      attemptNumber,
      attemptsRemaining: Math.max(0, MAX_FAILED_ATTEMPTS - attemptNumber)
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Muvaffaqiyatli login: hisoblagich 0 ga tushiriladi (yozuv o'chiriladi)
async function clearLoginAttempts(email, ip) {
  await ensureTable();
  await pool.query('DELETE FROM login_attempts WHERE email = $1 AND ip_address = $2', [email, ip]);
}

module.exports = {
  MAX_FAILED_ATTEMPTS,
  LOCK_MINUTES,
  ensureTable,
  reserveLoginAttempt,
  clearLoginAttempts
};
