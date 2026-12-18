const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { createNotification } = require('../utils/notify');

// GET /api/admin/overview - Platform-wide stats
router.get('/overview', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const stats = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM users) AS total_users,
        (SELECT COUNT(*)::int FROM users WHERE role = 'diner') AS diners,
        (SELECT COUNT(*)::int FROM donors) AS donors,
        (SELECT COUNT(*)::int FROM ngos) AS total_ngos,
        (SELECT COUNT(*)::int FROM ngos WHERE verified = FALSE) AS pending_ngos,
        (SELECT COUNT(*)::int FROM ngos WHERE verified = TRUE) AS verified_ngos,
        (SELECT COUNT(*)::int FROM restaurants) AS restaurants,
        (SELECT COUNT(*)::int FROM dishes) AS dishes,
        (SELECT COUNT(*)::int FROM food_listings) AS total_listings,
        (SELECT COUNT(*)::int FROM food_listings WHERE status = 'listed' AND expiry_time > NOW()) AS active_listings,
        (SELECT COUNT(*)::int FROM food_listings WHERE status = 'completed') AS completed_donations,
        (SELECT COALESCE(SUM(quantity), 0)::int FROM food_listings WHERE status = 'completed') AS meals_rescued,
        (SELECT COALESCE(SUM(quantity), 0)::int FROM food_listings WHERE status = 'expired') AS meals_wasted,
        (SELECT COUNT(*)::int FROM events WHERE event_type = 'search_performed') AS total_searches
    `);
    const s = stats.rows[0];
    res.json({
      ...s,
      co2_saved_kg: Number((s.meals_rescued * 1.0).toFixed(1)),
      food_saved_kg: Number((s.meals_rescued * 0.4).toFixed(1)),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load admin overview' });
  }
});

// GET /api/admin/users
router.get('/users', authenticate, requireRole('admin'), async (req, res) => {
  const { role } = req.query;
  try {
    const params = [];
    let where = '';
    if (role && role !== 'all') {
      params.push(role);
      where = 'WHERE role = $1';
    }
    const result = await pool.query(
      `SELECT id, name, email, role, phone, dietary_pref, is_active, created_at
       FROM users ${where}
       ORDER BY created_at DESC`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load users' });
  }
});

// PATCH /api/admin/users/:id/toggle
router.patch('/users/:id/toggle', authenticate, requireRole('admin'), async (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) {
    return res.status(400).json({ message: 'Cannot suspend your own admin account' });
  }
  try {
    const result = await pool.query(
      'UPDATE users SET is_active = NOT COALESCE(is_active, TRUE) WHERE id = $1 RETURNING id, name, email, role, is_active',
      [targetId]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'User not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update user status' });
  }
});

// GET /api/admin/ngos?status=pending|verified|all
router.get('/ngos', authenticate, requireRole('admin'), async (req, res) => {
  const { status } = req.query;
  let where = '';
  if (status === 'pending') where = 'WHERE n.verified = FALSE';
  if (status === 'verified') where = 'WHERE n.verified = TRUE';

  try {
    const result = await pool.query(
      `SELECT n.id, n.user_id, n.org_name, n.registration_no, n.address,
              n.capacity_meals, n.verified, n.phone, u.name, u.email, u.created_at
       FROM ngos n
       JOIN users u ON u.id = n.user_id
       ${where}
       ORDER BY n.verified ASC, n.id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load NGOs' });
  }
});

// Keep backward-compatible /ngos/pending
router.get('/ngos/pending', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT n.id, n.user_id, n.org_name, n.registration_no, n.address,
              n.capacity_meals, n.verified, n.phone, u.name, u.email
       FROM ngos n
       JOIN users u ON u.id = n.user_id
       WHERE n.verified = FALSE
       ORDER BY n.id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load pending NGOs' });
  }
});

// PATCH /api/admin/ngos/:id/verify
router.patch('/ngos/:id/verify', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      'UPDATE ngos SET verified = TRUE WHERE id = $1 RETURNING *',
      [Number(req.params.id)]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'NGO not found' });

    await createNotification(
      result.rows[0].user_id,
      'NGO Account Verified!',
      `Congratulations! ${result.rows[0].org_name} has been verified by TECHFOOD Admin. You can now browse and claim priority-matched surplus food.`,
      'success'
    );
    res.json({ message: 'NGO verified', ngo: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to verify NGO' });
  }
});

// PATCH /api/admin/ngos/:id/reject (revoke verification)
router.patch('/ngos/:id/reject', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      'UPDATE ngos SET verified = FALSE WHERE id = $1 RETURNING *',
      [Number(req.params.id)]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'NGO not found' });

    await createNotification(
      result.rows[0].user_id,
      'NGO Verification Status Updated',
      `Verification for ${result.rows[0].org_name} has been paused by Admin. Please contact support if needed.`,
      'warning'
    );
    res.json({ message: 'NGO verification revoked', ngo: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to revoke NGO' });
  }
});

// GET /api/admin/restaurants (both donor kitchens & discovery restaurants)
router.get('/restaurants', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const donors = await pool.query(
      `SELECT d.*, u.name AS owner_name, u.email,
              (SELECT COUNT(*)::int FROM food_listings l WHERE l.donor_id = d.id) AS listing_count
       FROM donors d
       JOIN users u ON u.id = d.user_id
       ORDER BY d.id DESC`
    );
    const discoveryRestaurants = await pool.query(
      `SELECT r.*, (SELECT COUNT(*)::int FROM dishes d WHERE d.restaurant_id = r.id) AS dish_count
       FROM restaurants r
       ORDER BY r.id DESC`
    );
    res.json({ donors: donors.rows, restaurants: discoveryRestaurants.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load restaurants' });
  }
});

// PATCH /api/admin/donors/:id/verify & reject
router.patch('/donors/:id/verify', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query('UPDATE donors SET verified = TRUE WHERE id = $1 RETURNING *', [Number(req.params.id)]);
    if (result.rows.length === 0) return res.status(404).json({ message: 'Donor not found' });
    await createNotification(result.rows[0].user_id, 'Restaurant / Donor Verified', `${result.rows[0].business_name} is now a verified TECHFOOD food donor.`, 'success');
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to verify donor' });
  }
});

router.patch('/donors/:id/reject', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query('UPDATE donors SET verified = FALSE WHERE id = $1 RETURNING *', [Number(req.params.id)]);
    if (result.rows.length === 0) return res.status(404).json({ message: 'Donor not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update donor' });
  }
});

// POST /api/admin/restaurants - add a discovery restaurant
router.post('/restaurants', authenticate, requireRole('admin'), async (req, res) => {
  const { name, cuisine, address, rating, phone, is_home_kitchen, description, price_range } = req.body;
  if (!name || !cuisine) return res.status(400).json({ message: 'Name and cuisine are required' });
  try {
    const result = await pool.query(
      `INSERT INTO restaurants (name, cuisine, address, latitude, longitude, rating, phone, is_home_kitchen, verified, description, price_range)
       VALUES ($1,$2,$3,12.9716,80.2206,$4,$5,$6,TRUE,$7,$8) RETURNING *`,
      [name, cuisine, address || 'Chennai', Number(rating) || 4.5, phone || null, Boolean(is_home_kitchen), description || null, price_range || '₹₹']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to add restaurant' });
  }
});

// GET /api/admin/listings - monitor all surplus food listings
router.get('/listings', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, d.business_name AS donor_name, n.org_name AS claimed_by
       FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       LEFT JOIN pickups p ON p.listing_id = l.id
       LEFT JOIN ngos n ON n.id = p.ngo_id
       ORDER BY l.created_at DESC
       LIMIT 100`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load listings' });
  }
});

// PATCH /api/admin/listings/:id/cancel
router.patch('/listings/:id/cancel', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      "UPDATE food_listings SET status = 'cancelled' WHERE id = $1 RETURNING *",
      [Number(req.params.id)]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Listing not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to cancel listing' });
  }
});

// GET /api/admin/reports - Comprehensive food discovery & waste-reduction reports
router.get('/reports', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const wasteSummary = await pool.query(`
      SELECT
        COUNT(*)::int AS total_listings,
        COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
        COUNT(*) FILTER (WHERE status = 'expired')::int AS expired,
        COUNT(*) FILTER (WHERE status = 'listed' AND expiry_time > NOW())::int AS active,
        COALESCE(SUM(quantity) FILTER (WHERE status = 'completed'), 0)::int AS meals_rescued,
        COALESCE(SUM(quantity) FILTER (WHERE status = 'expired'), 0)::int AS meals_wasted
      FROM food_listings
    `);

    const byCategory = await pool.query(`
      SELECT COALESCE(category, 'other') AS category,
             COUNT(*)::int AS listings,
             COALESCE(SUM(quantity) FILTER (WHERE status = 'completed'), 0)::int AS rescued,
             COALESCE(SUM(quantity) FILTER (WHERE status = 'expired'), 0)::int AS wasted,
             COALESCE(SUM(quantity), 0)::int AS total_meals
      FROM food_listings
      GROUP BY 1
      ORDER BY total_meals DESC
    `);

    const topDonors = await pool.query(`
      SELECT d.business_name, d.business_type,
             COUNT(l.id)::int AS listings,
             COALESCE(SUM(l.quantity) FILTER (WHERE l.status = 'completed'), 0)::int AS meals_donated
      FROM donors d
      LEFT JOIN food_listings l ON l.donor_id = d.id
      GROUP BY d.id
      ORDER BY meals_donated DESC, listings DESC
      LIMIT 10
    `);

    const topNgos = await pool.query(`
      SELECT n.org_name, n.verified,
             COUNT(p.id)::int AS total_claims,
             COUNT(p.id) FILTER (WHERE p.status = 'completed')::int AS completed,
             COALESCE(SUM(l.quantity) FILTER (WHERE p.status = 'completed'), 0)::int AS meals_collected
      FROM ngos n
      LEFT JOIN pickups p ON p.ngo_id = n.id
      LEFT JOIN food_listings l ON l.id = p.listing_id
      GROUP BY n.id
      ORDER BY meals_collected DESC, total_claims DESC
      LIMIT 10
    `);

    const topSearches = await pool.query(`
      SELECT COALESCE(payload->>'mood', payload->>'craving', 'general') AS tag,
             COUNT(*)::int AS searches
      FROM events
      WHERE event_type = 'search_performed'
      GROUP BY 1
      ORDER BY searches DESC
      LIMIT 10
    `);

    const w = wasteSummary.rows[0];
    const finished = w.completed + w.expired;
    res.json({
      generated_at: new Date().toISOString(),
      waste_reduction: {
        ...w,
        rescue_rate_percent: finished > 0 ? Math.round((w.completed / finished) * 100) : 100,
        food_saved_kg: Number((w.meals_rescued * 0.4).toFixed(1)),
        co2_saved_kg: Number((w.meals_rescued * 1.0).toFixed(1)),
      },
      by_category: byCategory.rows,
      top_donors: topDonors.rows,
      top_ngos: topNgos.rows,
      top_discovery_tags: topSearches.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to generate reports' });
  }
});

module.exports = router;
