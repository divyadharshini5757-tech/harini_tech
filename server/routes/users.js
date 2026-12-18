const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/profile
router.get('/profile', authenticate, async (req, res) => {
  try {
    const uRes = await pool.query(
      'SELECT id, name, email, role, phone, dietary_pref, bio, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    const user = uRes.rows[0];
    if (!user) return res.status(404).json({ message: 'User not found' });

    let roleProfile = null;
    if (user.role === 'donor') {
      const r = await pool.query('SELECT * FROM donors WHERE user_id = $1', [user.id]);
      roleProfile = r.rows[0] || null;
    } else if (user.role === 'ngo') {
      const r = await pool.query('SELECT * FROM ngos WHERE user_id = $1', [user.id]);
      roleProfile = r.rows[0] || null;
    }

    res.json({ ...user, profile: roleProfile });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load profile' });
  }
});

// PATCH /api/users/profile
router.patch('/profile', authenticate, async (req, res) => {
  const {
    name, phone, dietary_pref, bio,
    business_name, business_type, cuisine, description, address,
    org_name, capacity_meals, demand_categories,
  } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const uRes = await client.query(
      `UPDATE users
       SET name = COALESCE($1, name),
           phone = COALESCE($2, phone),
           dietary_pref = COALESCE($3, dietary_pref),
           bio = COALESCE($4, bio)
       WHERE id = $5
       RETURNING id, name, email, role, phone, dietary_pref, bio, created_at`,
      [name || null, phone ?? null, dietary_pref || null, bio ?? null, req.user.id]
    );

    if (req.user.role === 'donor') {
      await client.query(
        `UPDATE donors
         SET business_name = COALESCE($1, business_name),
             business_type = COALESCE($2, business_type),
             cuisine = COALESCE($3, cuisine),
             description = COALESCE($4, description),
             address = COALESCE($5, address),
             phone = COALESCE($6, phone)
         WHERE user_id = $7`,
        [business_name || null, business_type || null, cuisine || null, description ?? null, address || null, phone ?? null, req.user.id]
      );
    }

    if (req.user.role === 'ngo') {
      await client.query(
        `UPDATE ngos
         SET org_name = COALESCE($1, org_name),
             address = COALESCE($2, address),
             phone = COALESCE($3, phone),
             capacity_meals = COALESCE($4, capacity_meals),
             demand_categories = COALESCE($5, demand_categories)
         WHERE user_id = $6`,
        [
          org_name || null,
          address || null,
          phone ?? null,
          capacity_meals ? Number(capacity_meals) : null,
          Array.isArray(demand_categories) ? demand_categories : null,
          req.user.id,
        ]
      );
    }

    await client.query('COMMIT');
    res.json({ message: 'Profile updated', user: uRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to update profile' });
  } finally {
    client.release();
  }
});

// PATCH /api/users/password
router.patch('/password', authenticate, async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password || new_password.length < 6) {
    return res.status(400).json({ message: 'Current password and new password (min 6 chars) are required' });
  }

  try {
    const resUser = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const match = await bcrypt.compare(current_password, resUser.rows[0].password_hash);
    if (!match) return res.status(401).json({ message: 'Current password is incorrect' });

    const newHash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.user.id]);
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update password' });
  }
});

// GET /api/users/favorites
router.get('/favorites', authenticate, async (req, res) => {
  try {
    const dishes = await pool.query(
      `SELECT d.id AS dish_id, d.name AS dish, d.price, d.is_veg, d.mood_tags, d.craving_tags,
              d.ingredients, d.description, d.rating, d.calories, d.prep_time_min, d.is_home_food, d.wellness_note,
              r.id AS restaurant_id, r.name AS restaurant, r.cuisine, r.address, r.rating AS restaurant_rating,
              f.created_at AS saved_at
       FROM favorites f
       JOIN dishes d ON d.id = f.item_id
       JOIN restaurants r ON r.id = d.restaurant_id
       WHERE f.user_id = $1 AND f.item_type = 'dish'
       ORDER BY f.created_at DESC`,
      [req.user.id]
    );

    const restaurants = await pool.query(
      `SELECT r.*, f.created_at AS saved_at,
              (SELECT COUNT(*)::int FROM dishes d WHERE d.restaurant_id = r.id) AS dish_count
       FROM favorites f
       JOIN restaurants r ON r.id = f.item_id
       WHERE f.user_id = $1 AND f.item_type = 'restaurant'
       ORDER BY f.created_at DESC`,
      [req.user.id]
    );

    res.json({ dishes: dishes.rows, restaurants: restaurants.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load favorites' });
  }
});

// POST /api/users/favorites (toggle)
router.post('/favorites', authenticate, async (req, res) => {
  const { item_type, item_id } = req.body;
  if (!['dish', 'restaurant'].includes(item_type) || !item_id) {
    return res.status(400).json({ message: 'item_type (dish|restaurant) and item_id are required' });
  }

  try {
    const existing = await pool.query(
      'SELECT id FROM favorites WHERE user_id = $1 AND item_type = $2 AND item_id = $3',
      [req.user.id, item_type, Number(item_id)]
    );

    if (existing.rows.length > 0) {
      await pool.query('DELETE FROM favorites WHERE id = $1', [existing.rows[0].id]);
      return res.json({ saved: false, message: 'Removed from favorites' });
    }

    await pool.query(
      'INSERT INTO favorites (user_id, item_type, item_id) VALUES ($1, $2, $3)',
      [req.user.id, item_type, Number(item_id)]
    );
    res.status(201).json({ saved: true, message: 'Added to favorites' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update favorites' });
  }
});

// DELETE /api/users/favorites/:itemType/:itemId
router.delete('/favorites/:itemType/:itemId', authenticate, async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM favorites WHERE user_id = $1 AND item_type = $2 AND item_id = $3',
      [req.user.id, req.params.itemType, Number(req.params.itemId)]
    );
    res.json({ message: 'Removed from favorites' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to remove favorite' });
  }
});

module.exports = router;
