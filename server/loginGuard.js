const pool = require('./db');

// Brute-force protection: 3 consecutive failed attempts => 1-hour lock.
// State is stored solely on the server (PostgreSQL) and tracked per (email, IP) pair.
const MAX_FAILED_ATTEMPTS = 3;
const LOCK_MINUTES = 60;

let tableReady = null;

// Creates the table once (no need to run migrations manually)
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
      tableReady = null; // retry on the next request
      throw err;
    });
  }
  return tableReady;
}

/**
 * Atomically "reserves" an attempt BEFORE password verification.
 * The row is locked with FOR UPDATE so concurrent requests cannot bypass the limit.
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

    // Lock is still active: rejected even if the password is correct
    if (row.is_locked) {
      await client.query('COMMIT');
      return { blocked: true, minutesLeft: row.minutes_left };
    }

    // If a previous lock has expired, start counting from 1 for a new cycle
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

// Successful login: resets the counter (deletes the record)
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