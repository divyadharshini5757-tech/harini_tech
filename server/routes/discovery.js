const express = require('express');
const pool = require('../db');

const router = express.Router();

const MOOD_META = {
  happy: { label: 'Happy', subtitle: 'Vibrant, joyful flavors to celebrate good energy' },
  sad: { label: 'Sad', subtitle: 'Warm, soothing comfort bowls & serotonin boosters' },
  stressed: { label: 'Stressed', subtitle: 'Calming, gut-friendly & magnesium-rich dishes' },
  excited: { label: 'Excited', subtitle: 'Bold, spicy & festive bites to match your vibe' },
  comfort: { label: 'Comfort', subtitle: 'Cozy classics that feel like a warm hug' },
};

const CRAVING_META = {
  periods: { label: 'Periods Care', subtitle: 'Iron, magnesium, warm ginger & dark cacao relief' },
  wellness: { label: 'Wellness', subtitle: 'Anti-inflammatory, gut-friendly & balanced nutrition' },
  comfort: { label: 'Comfort', subtitle: 'Hearty, nostalgic & soul-soothing favorites' },
  home_food: { label: 'Home Food', subtitle: 'Wholesome home-cooked tiffins & traditional meals' },
  spicy: { label: 'Spicy', subtitle: 'Fiery pepper, chili & aromatic bold spices' },
  sweet: { label: 'Sweet', subtitle: 'Warm brownies, jaggery desserts & fresh fruit' },
  salty: { label: 'Salty & Crispy', subtitle: 'Savory crunch, street bites & seasoned classics' },
  healthy: { label: 'Healthy', subtitle: 'Clean protein, millets, salads & light bowls' },
};

// GET /api/discovery/search?mood=sad&craving=periods&homeFood=true&q=rice&veg=true&maxPrice=250&restaurantId=1
router.get('/search', async (req, res) => {
  const { mood, craving, homeFood, q, veg, maxPrice, restaurantId } = req.query;

  const conditions = [];
  const params = [];

  if (mood) {
    params.push(mood.toLowerCase());
    conditions.push(`$${params.length} = ANY(d.mood_tags)`);
  }
  if (craving) {
    params.push(craving.toLowerCase());
    conditions.push(`($${params.length} = ANY(d.craving_tags) OR $${params.length} = ANY(d.mood_tags) OR $${params.length} = ANY(d.tags))`);
  }
  if (homeFood === 'true') {
    conditions.push('(d.is_home_food = TRUE OR r.is_home_kitchen = TRUE)');
  }
  if (q && q.trim()) {
    params.push(`%${q.trim()}%`);
    conditions.push(
      `(d.name ILIKE $${params.length} OR r.name ILIKE $${params.length} OR r.cuisine ILIKE $${params.length} OR COALESCE(d.description,'') ILIKE $${params.length} OR EXISTS (SELECT 1 FROM UNNEST(COALESCE(d.ingredients, ARRAY[]::text[])) ing WHERE ing ILIKE $${params.length}))`
    );
  }
  if (veg === 'true') conditions.push('d.is_veg = TRUE');
  if (maxPrice && !isNaN(Number(maxPrice))) {
    params.push(Number(maxPrice));
    conditions.push(`d.price <= $${params.length}`);
  }
  if (restaurantId && !isNaN(Number(restaurantId))) {
    params.push(Number(restaurantId));
    conditions.push(`d.restaurant_id = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT d.id AS dish_id, d.name AS dish, d.price, d.is_veg, d.tags, d.mood_tags, d.craving_tags,
              d.ingredients, d.description, d.rating, d.calories, d.prep_time_min, d.is_home_food, d.wellness_note,
              r.id AS restaurant_id, r.name AS restaurant, r.cuisine, r.address, r.rating AS restaurant_rating,
              r.is_home_kitchen, r.opening_hours, r.phone AS restaurant_phone
       FROM dishes d
       JOIN restaurants r ON r.id = d.restaurant_id
       ${where}
       ORDER BY d.rating DESC NULLS LAST, r.rating DESC NULLS LAST, d.name
       LIMIT 60`,
      params
    );

    if (mood || craving || q) {
      await pool.query('INSERT INTO events (event_type, payload) VALUES ($1, $2)', [
        'search_performed',
        JSON.stringify({
          mood: mood || null,
          craving: craving || null,
          homeFood: homeFood === 'true',
          q: q || null,
          results: result.rows.length,
        }),
      ]);
    }

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/discovery/moods
router.get('/moods', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT mood, COUNT(*)::int AS dishes
       FROM dishes, UNNEST(mood_tags) AS mood
       GROUP BY mood
       ORDER BY dishes DESC`
    );
    const counts = Object.fromEntries(result.rows.map((r) => [r.mood, r.dishes]));
    const primary = ['happy', 'sad', 'stressed', 'excited'].map((key) => ({
      mood: key,
      label: MOOD_META[key].label,
      subtitle: MOOD_META[key].subtitle,
      dishes: counts[key] || 0,
    }));
    res.json({ primary, all: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/discovery/cravings
router.get('/cravings', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT craving, COUNT(*)::int AS dishes
       FROM dishes, UNNEST(craving_tags) AS craving
       GROUP BY craving
       ORDER BY dishes DESC`
    );
    const counts = Object.fromEntries(result.rows.map((r) => [r.craving, r.dishes]));
    const list = Object.keys(CRAVING_META).map((key) => ({
      craving: key,
      label: CRAVING_META[key].label,
      subtitle: CRAVING_META[key].subtitle,
      dishes: counts[key] || 0,
    }));
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/discovery/dishes/:id
router.get('/dishes/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT d.id AS dish_id, d.name AS dish, d.price, d.is_veg, d.tags, d.mood_tags, d.craving_tags,
              d.ingredients, d.description, d.rating, d.calories, d.prep_time_min, d.is_home_food, d.wellness_note,
              r.id AS restaurant_id, r.name AS restaurant, r.cuisine, r.address, r.rating AS restaurant_rating,
              r.phone AS restaurant_phone, r.opening_hours, r.is_home_kitchen, r.description AS restaurant_description
       FROM dishes d
       JOIN restaurants r ON r.id = d.restaurant_id
       WHERE d.id = $1`,
      [Number(req.params.id)]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Dish not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/discovery/restaurants?q=&cuisine=&food=&homeOnly=true
router.get('/restaurants', async (req, res) => {
  const { q, cuisine, food, homeOnly } = req.query;
  const conditions = [];
  const params = [];

  if (q && q.trim()) {
    params.push(`%${q.trim()}%`);
    conditions.push(`(r.name ILIKE $${params.length} OR r.cuisine ILIKE $${params.length} OR r.address ILIKE $${params.length})`);
  }
  if (cuisine && cuisine !== 'all') {
    params.push(cuisine);
    conditions.push(`LOWER(r.cuisine) = LOWER($${params.length})`);
  }
  if (food && food.trim()) {
    params.push(`%${food.trim()}%`);
    conditions.push(`EXISTS (SELECT 1 FROM dishes d2 WHERE d2.restaurant_id = r.id AND (d2.name ILIKE $${params.length} OR $${params.length} ILIKE ANY(d2.craving_tags)))`);
  }
  if (homeOnly === 'true') {
    conditions.push('r.is_home_kitchen = TRUE');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT r.*,
              COUNT(d.id)::int AS dish_count,
              COALESCE(ROUND(AVG(d.price))::int, 0) AS avg_price,
              COALESCE(ARRAY_AGG(d.name ORDER BY d.rating DESC) FILTER (WHERE d.id IS NOT NULL), ARRAY[]::text[]) AS signature_dishes
       FROM restaurants r
       LEFT JOIN dishes d ON d.restaurant_id = r.id
       ${where}
       GROUP BY r.id
       ORDER BY r.rating DESC NULLS LAST, r.name`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/discovery/restaurants/:id
router.get('/restaurants/:id', async (req, res) => {
  try {
    const rRes = await pool.query('SELECT * FROM restaurants WHERE id = $1', [Number(req.params.id)]);
    if (rRes.rows.length === 0) return res.status(404).json({ message: 'Restaurant not found' });

    const dRes = await pool.query(
      `SELECT id AS dish_id, name AS dish, price, is_veg, mood_tags, craving_tags,
              ingredients, description, rating, calories, prep_time_min, is_home_food, wellness_note
       FROM dishes
       WHERE restaurant_id = $1
       ORDER BY rating DESC NULLS LAST, name`,
      [Number(req.params.id)]
    );

    res.json({ ...rRes.rows[0], dishes: dRes.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
