const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const pool = require('./db');
const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const bookRoutes = require('./routes/bookRoutes');
const { ensureTable: ensureLoginAttemptsTable } = require('./loginGuard');

const app = express();
const PORT = process.env.PORT || 5000;

// Accurately detect client IP behind a reverse proxy such as Vercel or Render
// (login brute-force lockout relies on req.ip)
app.set('trust proxy', 1);

// 1. HTTP Security Headers (CSP disabled so Bootstrap CDN loads without issues)
app.use(helmet({
  contentSecurityPolicy: false
}));

// 2. CORS configuration
app.use(cors());

// 3. Request Size Limit (protection against DDoS and oversized payloads)
app.use(express.json({ limit: '10kb' }));

// 4. Rate Limiting (max 100 API requests per IP every 15 minutes)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' }
});

// Stricter brute-force rate limit for Login and Register (20 attempts per 15 minutes)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many authentication attempts, please try again later.' }
});

app.use('/api/', apiLimiter);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/books', bookRoutes);

// Health Check endpoint
app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.status(200).json({
      status: 'OK',
      message: 'Server and Neon PostgreSQL connected!',
      time: result.rows[0].now
    });
  } catch (err) {
    res.status(500).json({ status: 'ERROR', error: err.message });
  }
});

// Unknown API routes return JSON 404 instead of index.html
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Serve frontend static files through Express
app.use(express.static(path.join(__dirname, '../client')));

// SPA fallback: "/", "/register", and other frontend routes serve index.html (avoiding 404s)
app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

// Prepare the brute-force protection table upfront (retries on the first login request if it fails)
ensureLoginAttemptsTable().catch((err) => {
  console.error('Failed to prepare login_attempts table:', err.message);
});

// Bind to a port locally, and export the app as a serverless handler on Vercel
if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;