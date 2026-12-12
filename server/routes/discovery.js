const express = require('express');
const pool = require('../db');

const router = express.Router();

// GET /api/discovery/search?mood=spicy&q=rice&veg=true&maxPrice=250
router.get('/search', async (req, res) => {
  const { mood, q, veg, maxPrice } = req.query;

  const conditions = [];
  const params = [];

  if (mood) {
    params.push(mood.toLowerCase());
    conditions.push(`$${params.length} = ANY(d.mood_tags)`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(d.name ILIKE $${params.length} OR r.cuisine ILIKE $${params.length})`);
  }
  if (veg === 'true') conditions.push('d.is_veg = TRUE');
  if (maxPrice && !isNaN(Number(maxPrice))) {
    params.push(Number(maxPrice));
    conditions.push(`d.price <= $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT d.id AS dish_id, d.name AS dish, d.price, d.is_veg, d.mood_tags,
              r.id AS restaurant_id, r.name AS restaurant, r.cuisine, r.address, r.rating
       FROM dishes d
       JOIN restaurants r ON r.id = d.restaurant_id
       ${where}
       ORDER BY r.rating DESC NULLS LAST, d.name
       LIMIT 50`,
      params
    );

    await pool.query('INSERT INTO events (event_type, payload) VALUES ($1, $2)', [
      'search_performed',
      JSON.stringify({ mood: mood || null, q: q || null, results: result.rows.length }),
    ]);

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/discovery/moods : mood options for the frontend
router.get('/moods', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT mood, COUNT(*)::int AS dishes
       FROM dishes, UNNEST(mood_tags) AS mood
       GROUP BY mood
       ORDER BY dishes DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;