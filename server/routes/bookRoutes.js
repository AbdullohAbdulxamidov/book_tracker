const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/authMiddleware');

const router = express.Router();
router.use(authenticateToken);

// READ: Get user's all books with category (GET /api/books)
router.get('/', async (req, res) => {
  try {
    const query = `
      SELECT b.id, b.title, b.author, b.status, b.created_at,
             b.category_id, c.name AS category_name
      FROM books b
      LEFT JOIN categories c ON b.category_id = c.id
      WHERE b.user_id = $1
      ORDER BY b.created_at DESC
    `;
    const result = await pool.query(query, [req.user.userId]);
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch books' });
  }
});

// CREATE: Add new book (POST /api/books)
router.post('/', async (req, res) => {
  const { title, author, category_id, status } = req.body;

  if (!title || !author) {
    return res.status(400).json({ error: 'Title and author are required' });
  }

  const validStatuses = ['Plan to Read', 'Reading', 'Completed'];
  const bookStatus = validStatuses.includes(status) ? status : 'Plan to Read';

  try {
    const newBook = await pool.query(
      `INSERT INTO books (user_id, category_id, title, author, status)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.userId, category_id || null, title.trim(), author.trim(), bookStatus]
    );
    res.status(201).json(newBook.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to add book' });
  }
});

// UPDATE: Update book data or status (PUT /api/books/:id)
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { title, author, category_id, status } = req.body;

  if (!title || !author) {
    return res.status(400).json({ error: 'Title and author are required' });
  }

  try {
    const updatedBook = await pool.query(
      `UPDATE books
       SET title = $1, author = $2, category_id = $3, status = $4
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [title.trim(), author.trim(), category_id || null, status, id, req.user.userId]
    );

    if (updatedBook.rows.length === 0) {
      return res.status(404).json({ error: 'Book not found or unauthorized' });
    }
    res.status(200).json(updatedBook.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to update book' });
  }
});

// DELETE: Delete a book (DELETE /api/books/:id)
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const deletedBook = await pool.query(
      'DELETE FROM books WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, req.user.userId]
    );
    if (deletedBook.rows.length === 0) {
      return res.status(404).json({ error: 'Book not found or unauthorized' });
    }
    res.status(200).json({ message: 'Book deleted successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to delete book' });
  }
});

module.exports = router;