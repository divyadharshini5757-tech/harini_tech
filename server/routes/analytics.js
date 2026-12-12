const express = require('express');
const pool = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// Rough planning estimate; replace with a cited figure before presenting
const CO2_KG_PER_MEAL = 1;

// PUBLIC: overall impact numbers (no personal data)
router.get('/impact', async (req, res) => {
  try {
    const totals = await pool.query(
      `SELECT
         COUNT(*)::int AS total_listings,
         COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
         COUNT(*) FILTER (WHERE status = 'expired')::int AS expired,
         COALESCE(SUM(quantity) FILTER (WHERE status = 'completed'), 0)::int AS meals_rescued,
         COALESCE(SUM(quantity) FILTER (WHERE status = 'expired'), 0)::int AS meals_wasted
       FROM food_listings`
    );
    const timing = await pool.query(
      `SELECT
         ROUND((EXTRACT(EPOCH FROM AVG(p.claimed_at - l.created_at)) / 60)::numeric, 1) AS avg_minutes_to_claim
       FROM pickups p
       JOIN food_listings l ON l.id = p.listing_id`
    );

    const t = totals.rows[0];
    const finished = t.completed + t.expired;
    res.json({
      total_listings: t.total_listings,
      meals_rescued: t.meals_rescued,
      meals_wasted: t.meals_wasted,
      completed_pickups: t.completed,
      expired_listings: t.expired,
      success_rate_percent: finished > 0 ? Math.round((t.completed / finished) * 100) : null,
      avg_minutes_to_claim: timing.rows[0].avg_minutes_to_claim,
      estimated_co2_saved_kg: t.meals_rescued * CO2_KG_PER_MEAL,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DONOR: my own numbers
router.get('/donor', authenticate, requireRole('donor'), async (req, res) => {
  try {
    const summary = await pool.query(
      `SELECT
         COUNT(*)::int AS total_listings,
         COUNT(*) FILTER (WHERE l.status = 'completed')::int AS completed,
         COUNT(*) FILTER (WHERE l.status = 'expired')::int AS expired,
         COALESCE(SUM(l.quantity) FILTER (WHERE l.status = 'completed'), 0)::int AS meals_donated
       FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       WHERE d.user_id = $1`,
      [req.user.id]
    );
    const byCategory = await pool.query(
      `SELECT COALESCE(l.category, 'other') AS category,
              COUNT(*)::int AS listings,
              COALESCE(SUM(l.quantity), 0)::int AS meals
       FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       WHERE d.user_id = $1
       GROUP BY 1
       ORDER BY meals DESC`,
      [req.user.id]
    );
    const byDay = await pool.query(
      `SELECT EXTRACT(DOW FROM l.created_at AT TIME ZONE 'Asia/Kolkata')::int AS day_of_week,
              COUNT(*)::int AS listings,
              COALESCE(SUM(l.quantity), 0)::int AS meals
       FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       WHERE d.user_id = $1
       GROUP BY 1
       ORDER BY 1`,
      [req.user.id]
    );

    res.json({
      summary: summary.rows[0],
      by_category: byCategory.rows,
      by_day_of_week: byDay.rows, // 0 = Sunday ... 6 = Saturday
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// NGO: my own numbers
router.get('/ngo', authenticate, requireRole('ngo'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         COUNT(*)::int AS claims,
         COUNT(*) FILTER (WHERE p.status = 'completed')::int AS completed,
         COUNT(*) FILTER (WHERE p.status = 'no_show')::int AS no_shows,
         COALESCE(SUM(l.quantity) FILTER (WHERE p.status = 'completed'), 0)::int AS meals_received
       FROM pickups p
       JOIN ngos n ON n.id = p.ngo_id
       JOIN food_listings l ON l.id = p.listing_id
       WHERE n.user_id = $1`,
      [req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;