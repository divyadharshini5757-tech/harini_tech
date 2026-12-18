const express = require('express');
const pool = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { createNotification, notifyVerifiedNgos } = require('../utils/notify');

const router = express.Router();

const AVG_SPEED_KMH = 25; // assumed city travel speed

function distanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return 3.5;
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// PUBLIC: Live Surplus Food Availability Board (read-only overview for visitors & diners)
router.get('/public', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.id, l.title, l.category, l.description, l.is_veg, l.quantity, l.unit,
              l.expiry_time, l.pickup_start, l.pickup_end, l.status, l.created_at,
              d.business_name AS donor, d.business_type, d.address
       FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       WHERE l.status = 'listed' AND l.expiry_time > NOW() AND l.pickup_end > NOW()
       ORDER BY l.expiry_time ASC
       LIMIT 30`
    );
    const now = Date.now();
    const enriched = result.rows.map((l) => {
      const hoursLeft = Math.max(0, (new Date(l.expiry_time).getTime() - now) / 3600000);
      return {
        ...l,
        hours_left: Number(hoursLeft.toFixed(1)),
        urgency: hoursLeft <= 2 ? 'Critical' : hoursLeft <= 5 ? 'High' : 'Standard',
      };
    });
    res.json(enriched);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DONOR: create a surplus listing
router.post('/', authenticate, requireRole('donor'), async (req, res) => {
  const { title, category, description, is_veg, quantity, unit, prepared_at, expiry_time, pickup_start, pickup_end } = req.body;

  if (!title || !quantity || !expiry_time || !pickup_start || !pickup_end) {
    return res.status(400).json({
      message: 'title, quantity, expiry_time, pickup_start and pickup_end are required',
    });
  }
  const expiry = new Date(expiry_time);
  const start = new Date(pickup_start);
  const end = new Date(pickup_end);
  if (isNaN(expiry) || isNaN(start) || isNaN(end)) {
    return res.status(400).json({ message: 'Invalid date format.' });
  }
  if (expiry <= new Date()) return res.status(400).json({ message: 'Expiry time must be in the future' });
  if (end <= start) return res.status(400).json({ message: 'Pickup window end must be after pickup start' });
  if (end > expiry) return res.status(400).json({ message: 'Pickup window must end before the food expires' });

  try {
    const donor = await pool.query('SELECT id, business_name, verified FROM donors WHERE user_id = $1', [req.user.id]);
    if (donor.rows.length === 0) return res.status(404).json({ message: 'Donor profile not found' });

    const result = await pool.query(
      `INSERT INTO food_listings
         (donor_id, title, category, description, is_veg, quantity, unit, prepared_at, expiry_time, pickup_start, pickup_end)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        donor.rows[0].id,
        title.trim(),
        category || 'cooked',
        description || null,
        is_veg !== false,
        Number(quantity),
        unit || 'meals',
        prepared_at || new Date(),
        expiry,
        start,
        end,
      ]
    );

    await pool.query('INSERT INTO events (event_type, user_id, payload) VALUES ($1, $2, $3)', [
      'listing_created',
      req.user.id,
      JSON.stringify({ listing_id: result.rows[0].id, quantity: Number(quantity) }),
    ]);

    const hoursLeft = Math.max(0.5, (expiry.getTime() - Date.now()) / 3600000).toFixed(1);
    await notifyVerifiedNgos(
      hoursLeft <= 3 ? 'Urgent Surplus Food Alert' : 'New Surplus Food Listed',
      `${donor.rows[0].business_name} posted ${quantity} ${unit || 'meals'} of "${title}" (expires in ~${hoursLeft}h).`,
      hoursLeft <= 3 ? 'urgent' : 'info'
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DONOR: see my own listings
router.get('/mine', authenticate, requireRole('donor'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, p.id AS pickup_id, p.status AS pickup_status, p.scheduled_time, n.org_name AS claimed_by
       FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       LEFT JOIN pickups p ON p.listing_id = l.id
       LEFT JOIN ngos n ON n.id = p.ngo_id
       WHERE d.user_id = $1
       ORDER BY l.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DONOR: update listing availability / quantity / details
router.patch('/:id', authenticate, requireRole('donor'), async (req, res) => {
  const listingId = Number(req.params.id);
  const { title, quantity, description, category, status, expiry_time, pickup_end } = req.body;

  try {
    const check = await pool.query(
      `SELECT l.* FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       WHERE l.id = $1 AND d.user_id = $2`,
      [listingId, req.user.id]
    );
    const existing = check.rows[0];
    if (!existing) return res.status(404).json({ message: 'Listing not found' });
    if (!['listed', 'cancelled'].includes(existing.status)) {
      return res.status(409).json({ message: `Cannot edit listing once it is ${existing.status}` });
    }

    const nextStatus = status && ['listed', 'cancelled'].includes(status) ? status : existing.status;
    const result = await pool.query(
      `UPDATE food_listings
       SET title = COALESCE($1, title),
           quantity = COALESCE($2, quantity),
           description = COALESCE($3, description),
           category = COALESCE($4, category),
           status = $5,
           expiry_time = COALESCE($6, expiry_time),
           pickup_end = COALESCE($7, pickup_end)
       WHERE id = $8
       RETURNING *`,
      [
        title || null,
        quantity ? Number(quantity) : null,
        description ?? null,
        category || null,
        nextStatus,
        expiry_time ? new Date(expiry_time) : null,
        pickup_end ? new Date(pickup_end) : null,
        listingId,
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update listing' });
  }
});

// DONOR: delete unclaimed listing
router.delete('/:id', authenticate, requireRole('donor'), async (req, res) => {
  const listingId = Number(req.params.id);
  try {
    const result = await pool.query(
      `DELETE FROM food_listings l
       USING donors d
       WHERE l.donor_id = d.id AND l.id = $1 AND d.user_id = $2 AND l.status IN ('listed', 'cancelled', 'expired')
       RETURNING l.id`,
      [listingId, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Listing not found or already claimed' });
    }
    res.json({ message: 'Listing removed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete listing' });
  }
});

// NGO: Expiry-aware priority matching based on food expiry, travel feasibility & NGO demand/capacity
router.get('/available', authenticate, requireRole('ngo'), async (req, res) => {
  try {
    const ngoResult = await pool.query('SELECT * FROM ngos WHERE user_id = $1', [req.user.id]);
    const ngo = ngoResult.rows[0];
    if (!ngo) return res.status(404).json({ message: 'NGO profile not found' });
    if (!ngo.verified) {
      return res.status(403).json({
        code: 'NGO_UNVERIFIED',
        message: 'Your NGO account is pending Admin verification. Once approved, priority-matched surplus food will appear here.',
      });
    }

    const listings = await pool.query(
      `SELECT l.*, d.business_name, d.business_type, d.address, d.latitude, d.longitude, d.phone AS donor_phone
       FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       WHERE l.status = 'listed' AND l.expiry_time > NOW() AND l.pickup_end > NOW()`
    );

    const now = new Date();
    const demandCats = Array.isArray(ngo.demand_categories) ? ngo.demand_categories : ['cooked', 'bakery', 'produce', 'packaged', 'home_food'];
    const matches = [];

    for (const l of listings.rows) {
      const dist = distanceKm(ngo.latitude, ngo.longitude, l.latitude, l.longitude);
      const travelMinutes = (dist / AVG_SPEED_KMH) * 60;

      const earliestStart = new Date(Math.max(now.getTime(), new Date(l.pickup_start).getTime()));
      const arrival = new Date(earliestStart.getTime() + travelMinutes * 60000);
      const deadline = new Date(Math.min(new Date(l.expiry_time).getTime(), new Date(l.pickup_end).getTime()));

      if (arrival > deadline) continue; // cannot be collected safely before expiry

      const hoursLeft = (new Date(l.expiry_time) - now) / 3600000;
      const urgencyScore = 50 / (1 + hoursLeft / 2); // closer to expiry = higher urgency (0..50)
      const distanceScore = 30 / (1 + dist / 3);     // nearer = higher (0..30)
      const fitsCapacity = l.quantity <= (ngo.capacity_meals || 50);
      const fitsDemand = demandCats.includes(l.category || 'cooked');
      const demandScore = (fitsCapacity ? 12 : 6) + (fitsDemand ? 8 : 2); // (0..20)
      const totalScore = urgencyScore + distanceScore + demandScore;

      matches.push({
        id: l.id,
        title: l.title,
        category: l.category,
        description: l.description,
        is_veg: l.is_veg,
        quantity: l.quantity,
        unit: l.unit,
        donor: l.business_name,
        donor_type: l.business_type,
        donor_phone: l.donor_phone,
        address: l.address,
        expiry_time: l.expiry_time,
        pickup_start: l.pickup_start,
        pickup_end: l.pickup_end,
        distance_km: Number(dist.toFixed(2)),
        travel_minutes: Math.round(travelMinutes),
        hours_left: Number(hoursLeft.toFixed(1)),
        urgency_score: Number(urgencyScore.toFixed(1)),
        distance_score: Number(distanceScore.toFixed(1)),
        demand_score: Number(demandScore.toFixed(1)),
        score: Number(totalScore.toFixed(1)),
        priority_level: hoursLeft <= 2.5 || totalScore >= 72 ? 'Critical' : hoursLeft <= 5 || totalScore >= 55 ? 'High' : 'Normal',
      });
    }

    matches.sort((a, b) => b.score - a.score);
    res.json(matches);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// NGO: request / claim a listing
router.post('/:id/claim', authenticate, requireRole('ngo'), async (req, res) => {
  const listingId = parseInt(req.params.id, 10);
  const { scheduled_time } = req.body || {};

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const ngoResult = await client.query('SELECT * FROM ngos WHERE user_id = $1', [req.user.id]);
    const ngo = ngoResult.rows[0];
    if (!ngo) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'NGO profile not found' });
    }
    if (!ngo.verified) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Your NGO is not verified yet' });
    }

    const listingResult = await client.query(
      `SELECT l.*, d.user_id AS donor_user_id, d.business_name
       FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       WHERE l.id = $1 FOR UPDATE OF l`,
      [listingId]
    );
    const listing = listingResult.rows[0];
    if (!listing) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Listing not found' });
    }
    if (listing.status !== 'listed' || new Date(listing.expiry_time) <= new Date()) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Listing is no longer available' });
    }

    const now = new Date();
    const windowStart = new Date(listing.pickup_start);
    const defaultPickup = now > windowStart ? now : windowStart;
    const pickupTime = scheduled_time ? new Date(scheduled_time) : defaultPickup;

    if (isNaN(pickupTime) || pickupTime < windowStart || pickupTime > new Date(listing.pickup_end)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Scheduled pickup time must be inside the pickup window' });
    }

    await client.query('INSERT INTO pickups (listing_id, ngo_id, scheduled_time) VALUES ($1, $2, $3)', [
      listingId, ngo.id, pickupTime,
    ]);
    await client.query("UPDATE food_listings SET status = 'claimed' WHERE id = $1", [listingId]);
    await client.query('INSERT INTO events (event_type, user_id, payload) VALUES ($1, $2, $3)', [
      'listing_claimed',
      req.user.id,
      JSON.stringify({ listing_id: listingId, ngo_id: ngo.id }),
    ]);

    await client.query('COMMIT');

    await createNotification(
      listing.donor_user_id,
      'Surplus Food Claimed by NGO',
      `${ngo.org_name} claimed "${listing.title}" (${listing.quantity} ${listing.unit}). Scheduled pickup: ${pickupTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
      'success'
    );

    res.json({ message: 'Surplus donation claimed successfully', listing_id: listingId, scheduled_time: pickupTime });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
});

module.exports = router;
