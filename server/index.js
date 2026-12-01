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

// Vercel/Render kabi reverse proxy ortida mijoz IP manzilini to'g'ri aniqlash
// (login brute-force blokirovkasi req.ip ga tayanadi)
app.set('trust proxy', 1);

// 1. HTTP Security Headers (Bootstrap CDN ishlashi uchun CSP moslangan)
app.use(helmet({
  contentSecurityPolicy: false
}));

// 2. CORS konfiguratsiyasi
app.use(cors());

// 3. Request Size Limit (DDoS va katta payload hujumlaridan himoya)
app.use(express.json({ limit: '10kb' }));

// 4. Rate Limiting (15 daqiqada bitta IP dan maksimal 100 ta API so'rov)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' }
});

// Login va Register uchun yanada qattiqroq Brute-Force himoyasi (15 daqiqada 20 urinish)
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

// Noma'lum API yo'llari index.html emas, JSON 404 qaytaradi
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Frontend static fayllarini Express orqali uzatish
app.use(express.static(path.join(__dirname, '../client')));

// SPA fallback: "/", "/register" va boshqa frontend yo'llari index.html ni oladi (404 bo'lmaydi)
app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

// Brute-force himoyasi jadvalini oldindan tayyorlab qo'yish (xato bo'lsa, birinchi login so'rovida qayta urinadi)
ensureLoginAttemptsTable().catch((err) => {
  console.error('Failed to prepare login_attempts table:', err.message);
});

// Lokal muhitda portga ulanish, Vercel'da esa serverless eksport
if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;