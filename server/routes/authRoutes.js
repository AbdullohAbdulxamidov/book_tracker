const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const {
  LOCK_MINUTES,
  reserveLoginAttempt,
  clearLoginAttempts
} = require('../loginGuard');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeEmail = (email) => email.toLowerCase().trim().slice(0, 254);
// app.set('trust proxy', 1) tufayli req.ip Vercel/proxy ortida haqiqiy mijoz IP sini beradi
const clientIp = (req) => (req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);

function sendLocked(res, minutesLeft) {
  res.set('Retry-After', String(minutesLeft * 60));
  return res.status(429).json({
    error: `Too many failed login attempts. Login is blocked for ${LOCK_MINUTES / 60} hour. ` +
      `Try again in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
    retryAfterMinutes: minutesLeft
  });
}

// 1. REGISTER: POST /api/auth/register
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;

  // Input validation
  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' ||
      !name.trim() || !email.trim() || !password) {
    return res.status(400).json({ error: 'All fields (name, email, password) are required.' });
  }
  if (name.trim().length < 3) {
    return res.status(400).json({ error: 'Full name must be at least 3 characters.' });
  }
  if (!EMAIL_RE.test(email.trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  try {
    const normalizedEmail = normalizeEmail(email);

    // Email band emasligini tekshirish
    const userExists = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (userExists.rows.length > 0) {
      return res.status(409).json({ error: 'Email is already registered.' });
    }

    // Parolni xeshlash
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Bazaga yozish (Parametrli so'rov - SQL Injection himoyasi)
    const newUser = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, created_at',
      [name.trim(), normalizedEmail, passwordHash]
    );

    res.status(201).json({
      message: 'User registered successfully',
      user: newUser.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// 2. LOGIN: POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = normalizeEmail(email);
  const ip = clientIp(req);

  try {
    // Brute-force himoyasi: urinish parol tekshirilishidan oldin hisobga olinadi
    const guard = await reserveLoginAttempt(normalizedEmail, ip);
    if (guard.blocked) {
      return sendLocked(res, guard.minutesLeft);
    }

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [normalizedEmail]);
    const user = result.rows[0];
    const isMatch = user ? await bcrypt.compare(password, user.password_hash) : false;

    if (!isMatch) {
      // 3-xato urinish: darhol 1 soatlik blok
      if (guard.attemptsRemaining === 0) {
        return sendLocked(res, LOCK_MINUTES);
      }
      return res.status(401).json({
        error: `Invalid credentials. ${guard.attemptsRemaining} attempt${guard.attemptsRemaining === 1 ? '' : 's'} ` +
          `left before a ${LOCK_MINUTES / 60}-hour lockout.`,
        attemptsRemaining: guard.attemptsRemaining
      });
    }

    // Muvaffaqiyatli login: xato urinishlar hisoblagichi 0 ga qaytariladi
    await clearLoginAttempts(normalizedEmail, ip);

    // JWT Token generatsiya qilish
    const token = jwt.sign(
      { userId: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(200).json({
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email }
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error during login' });
  }
});

module.exports = router;
