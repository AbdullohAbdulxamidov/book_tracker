const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/authMiddleware');

const router = express.Router();

// Protect all category routes
router.use(authenticateToken);

// READ: Foydalanuvchining barcha kategoriyalarini olish (GET /api/categories)
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM categories WHERE user_id = $1 ORDER BY name ASC',
      [req.user.userId]
    );
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// CREATE: Create new category (POST /api/categories)
router.post('/', async (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Category name is required' });
  }

  try {
    const newCategory = await pool.query(
      'INSERT INTO categories (user_id, name) VALUES ($1, $2) RETURNING *',
      [req.user.userId, name.trim()]
    );
    res.status(201).json(newCategory.rows[0]);
  } catch (err) {
    if (err.code === '23505') { // PostgreSQL unique constraint error
      return res.status(409).json({ error: 'You already have a category with this name' });
    }
    console.error(err.message);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

// DELETE: Delete a category (DELETE /api/categories/:id)
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'DELETE FROM categories WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, req.user.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found or unauthorized' });
    }
    res.status(200).json({ message: 'Category deleted', category: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

module.exports = router;