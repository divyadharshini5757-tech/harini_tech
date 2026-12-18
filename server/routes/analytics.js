const express = require('express');
const pool = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// Standard UNEP/FAO estimate ~2.5 kg CO2e per kg food; ~0.4 kg per meal => ~1.0 kg CO2 per meal
const CO2_KG_PER_MEAL = 1.0;
const KG_PER_MEAL = 0.4;

// PUBLIC: overall impact numbers & waste-reduction report
router.get('/impact', async (req, res) => {
  try {
    const totals = await pool.query(
      `SELECT
         COUNT(*)::int AS total_listings,
         COUNT(*) FILTER (WHERE status = 'listed' AND expiry_time > NOW())::int AS active_listings,
         COALESCE(SUM(quantity) FILTER (WHERE status = 'listed' AND expiry_time > NOW()), 0)::int AS active_meals,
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
    const partners = await pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM donors) AS donors_count,
         (SELECT COUNT(*)::int FROM ngos WHERE verified = TRUE) AS verified_ngos,
         (SELECT COUNT(*)::int FROM restaurants) AS restaurants_count,
         (SELECT COUNT(*)::int FROM dishes) AS dishes_count`
    );
    const byCategory = await pool.query(
      `SELECT COALESCE(category, 'other') AS category,
              COUNT(*)::int AS listings,
              COALESCE(SUM(quantity) FILTER (WHERE status = 'completed'), 0)::int AS rescued_meals,
              COALESCE(SUM(quantity), 0)::int AS total_meals
       FROM food_listings
       GROUP BY 1
       ORDER BY total_meals DESC`
    );

    const t = totals.rows[0];
    const finished = t.completed + t.expired;
    res.json({
      total_listings: t.total_listings,
      active_listings: t.active_listings,
      active_meals: t.active_meals,
      meals_rescued: t.meals_rescued,
      meals_wasted: t.meals_wasted,
      food_saved_kg: Number((t.meals_rescued * KG_PER_MEAL).toFixed(1)),
      completed_pickups: t.completed,
      expired_listings: t.expired,
      success_rate_percent: finished > 0 ? Math.round((t.completed / finished) * 100) : 100,
      avg_minutes_to_claim: timing.rows[0].avg_minutes_to_claim,
      estimated_co2_saved_kg: Number((t.meals_rescued * CO2_KG_PER_MEAL).toFixed(1)),
      partners: partners.rows[0],
      by_category: byCategory.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DONOR: my own impact report
router.get('/donor', authenticate, requireRole('donor'), async (req, res) => {
  try {
    const summary = await pool.query(
      `SELECT
         COUNT(*)::int AS total_listings,
         COUNT(*) FILTER (WHERE l.status = 'listed' AND l.expiry_time > NOW())::int AS active_listings,
         COUNT(*) FILTER (WHERE l.status = 'claimed' OR l.status = 'picked_up')::int AS in_progress,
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

    const s = summary.rows[0];
    res.json({
      summary: {
        ...s,
        co2_saved_kg: Number((s.meals_donated * CO2_KG_PER_MEAL).toFixed(1)),
        food_saved_kg: Number((s.meals_donated * KG_PER_MEAL).toFixed(1)),
      },
      by_category: byCategory.rows,
      by_day_of_week: byDay.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// NGO: my own impact report
router.get('/ngo', authenticate, requireRole('ngo'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         COUNT(*)::int AS claims,
         COUNT(*) FILTER (WHERE p.status IN ('claimed','picked_up'))::int AS active_pickups,
         COUNT(*) FILTER (WHERE p.status = 'completed')::int AS completed,
         COUNT(*) FILTER (WHERE p.status = 'no_show')::int AS no_shows,
         COALESCE(SUM(l.quantity) FILTER (WHERE p.status = 'completed'), 0)::int AS meals_received
       FROM pickups p
       JOIN ngos n ON n.id = p.ngo_id
       JOIN food_listings l ON l.id = p.listing_id
       WHERE n.user_id = $1`,
      [req.user.id]
    );
    const ngoInfo = await pool.query('SELECT org_name, verified, capacity_meals, demand_categories FROM ngos WHERE user_id = $1', [req.user.id]);
    const row = result.rows[0];
    res.json({
      ...row,
      co2_saved_kg: Number((row.meals_received * CO2_KG_PER_MEAL).toFixed(1)),
      ngo: ngoInfo.rows[0] || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
