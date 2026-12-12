const express = require('express');
const pool = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

const AVG_SPEED_KMH = 25; // assumed city travel speed

function distanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// DONOR: create a listing
router.post('/', authenticate, requireRole('donor'), async (req, res) => {
  const { title, category, quantity, unit, prepared_at, expiry_time, pickup_start, pickup_end } = req.body;

  if (!title || !quantity || !expiry_time || !pickup_start || !pickup_end) {
    return res.status(400).json({
      message: 'title, quantity, expiry_time, pickup_start and pickup_end are required',
    });
  }
  const expiry = new Date(expiry_time);
  const start = new Date(pickup_start);
  const end = new Date(pickup_end);
  if (isNaN(expiry) || isNaN(start) || isNaN(end)) {
    return res.status(400).json({ message: 'Invalid date format. Use e.g. 2026-12-12T20:00:00+05:30' });
  }
  if (expiry <= new Date()) return res.status(400).json({ message: 'expiry_time must be in the future' });
  if (end <= start) return res.status(400).json({ message: 'pickup_end must be after pickup_start' });
  if (end > expiry) return res.status(400).json({ message: 'pickup window must end before the food expires' });

  try {
    const donor = await pool.query('SELECT id FROM donors WHERE user_id = $1', [req.user.id]);
    if (donor.rows.length === 0) return res.status(404).json({ message: 'Donor profile not found' });

    const result = await pool.query(
      `INSERT INTO food_listings
         (donor_id, title, category, quantity, unit, prepared_at, expiry_time, pickup_start, pickup_end)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [donor.rows[0].id, title, category, quantity, unit || 'meals', prepared_at || null, expiry, start, end]
    );

    await pool.query('INSERT INTO events (event_type, user_id, payload) VALUES ($1, $2, $3)', [
      'listing_created',
      req.user.id,
      JSON.stringify({ listing_id: result.rows[0].id, quantity }),
    ]);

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
      `SELECT l.* FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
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

// NGO: expiry-aware matching. Only collectable listings, ranked best-first.
router.get('/available', authenticate, requireRole('ngo'), async (req, res) => {
  try {
    const ngoResult = await pool.query('SELECT * FROM ngos WHERE user_id = $1', [req.user.id]);
    const ngo = ngoResult.rows[0];
    if (!ngo) return res.status(404).json({ message: 'NGO profile not found' });
    if (!ngo.verified) return res.status(403).json({ message: 'Your NGO is not verified yet' });

    const listings = await pool.query(
      `SELECT l.*, d.business_name, d.address, d.latitude, d.longitude
       FROM food_listings l
       JOIN donors d ON d.id = l.donor_id
       WHERE l.status = 'listed' AND l.expiry_time > NOW() AND l.pickup_end > NOW()`
    );

    const now = new Date();
    const matches = [];

    for (const l of listings.rows) {
      const dist = distanceKm(ngo.latitude, ngo.longitude, l.latitude, l.longitude);
      const travelMinutes = (dist / AVG_SPEED_KMH) * 60;

      const earliestStart = new Date(Math.max(now.getTime(), new Date(l.pickup_start).getTime()));
      const arrival = new Date(earliestStart.getTime() + travelMinutes * 60000);
      const deadline = new Date(Math.min(new Date(l.expiry_time).getTime(), new Date(l.pickup_end).getTime()));

      if (arrival > deadline) continue; // cannot be collected safely in time

      const hoursLeft = (new Date(l.expiry_time) - now) / 3600000;
      const urgencyScore = 50 / (1 + hoursLeft);       // closer to expiry = higher
      const distanceScore = 30 / (1 + dist);           // nearer = higher
      const capacityScore = l.quantity <= ngo.capacity_meals ? 20 : 10;

      matches.push({
        id: l.id,
        title: l.title,
        category: l.category,
        quantity: l.quantity,
        unit: l.unit,
        donor: l.business_name,
        address: l.address,
        expiry_time: l.expiry_time,
        pickup_start: l.pickup_start,
        pickup_end: l.pickup_end,
        distance_km: Number(dist.toFixed(2)),
        travel_minutes: Math.round(travelMinutes),
        hours_left: Number(hoursLeft.toFixed(2)),
        score: Number((urgencyScore + distanceScore + capacityScore).toFixed(2)),
      });
    }

    matches.sort((a, b) => b.score - a.score);
    res.json(matches);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// NGO: claim a listing
router.post('/:id/claim', authenticate, requireRole('ngo'), async (req, res) => {
  const listingId = parseInt(req.params.id, 10);
  const { scheduled_time } = req.body;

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

    // lock the row so two NGOs cannot claim the same listing
    const listingResult = await client.query('SELECT * FROM food_listings WHERE id = $1 FOR UPDATE', [listingId]);
    const listing = listingResult.rows[0];
    if (!listing) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Listing not found' });
    }
    if (listing.status !== 'listed' || new Date(listing.expiry_time) <= new Date()) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Listing is no longer available' });
    }

    const pickupTime = scheduled_time ? new Date(scheduled_time) : new Date(listing.pickup_start);
    if (isNaN(pickupTime) || pickupTime < new Date(listing.pickup_start) || pickupTime > new Date(listing.pickup_end)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'scheduled_time must be inside the pickup window' });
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
    res.json({ message: 'Listing claimed', listing_id: listingId, scheduled_time: pickupTime });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
});

module.exports = router;