const express = require('express');
const pool = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { createNotification } = require('../utils/notify');

const router = express.Router();

// NGO: list my pickups (active + history)
router.get('/mine', authenticate, requireRole('ngo'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.id, p.status, p.scheduled_time, p.claimed_at, p.completed_at,
              l.id AS listing_id, l.title, l.category, l.quantity, l.unit, l.expiry_time, l.pickup_end,
              d.business_name, d.address, d.phone AS donor_phone
       FROM pickups p
       JOIN ngos n ON n.id = p.ngo_id
       JOIN food_listings l ON l.id = p.listing_id
       JOIN donors d ON d.id = l.donor_id
       WHERE n.user_id = $1
       ORDER BY p.claimed_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DONOR: list pickups / requests on my listings
router.get('/incoming', authenticate, requireRole('donor'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.id, p.status, p.scheduled_time, p.claimed_at, p.completed_at,
              l.id AS listing_id, l.title, l.category, l.quantity, l.unit, l.expiry_time,
              n.org_name, n.phone, n.address AS ngo_address, n.registration_no
       FROM pickups p
       JOIN food_listings l ON l.id = p.listing_id
       JOIN donors d ON d.id = l.donor_id
       JOIN ngos n ON n.id = p.ngo_id
       WHERE d.user_id = $1
       ORDER BY p.claimed_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// NGO: mark food as picked up
router.patch('/:id/picked-up', authenticate, requireRole('ngo'), async (req, res) => {
  const pickupId = parseInt(req.params.id, 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const found = await client.query(
      `SELECT p.id, p.status, p.listing_id, l.expiry_time, l.title, d.user_id AS donor_user_id, n.org_name
       FROM pickups p
       JOIN ngos n ON n.id = p.ngo_id
       JOIN food_listings l ON l.id = p.listing_id
       JOIN donors d ON d.id = l.donor_id
       WHERE p.id = $1 AND n.user_id = $2
       FOR UPDATE OF p`,
      [pickupId, req.user.id]
    );
    const pickup = found.rows[0];
    if (!pickup) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Pickup not found' });
    }
    if (pickup.status !== 'claimed') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: `Pickup is already ${pickup.status}` });
    }
    if (new Date(pickup.expiry_time) <= new Date()) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'This food has expired and cannot be collected' });
    }

    await client.query("UPDATE pickups SET status = 'picked_up' WHERE id = $1", [pickupId]);
    await client.query("UPDATE food_listings SET status = 'picked_up' WHERE id = $1", [pickup.listing_id]);
    await client.query('INSERT INTO events (event_type, user_id, payload) VALUES ($1, $2, $3)', [
      'pickup_picked_up',
      req.user.id,
      JSON.stringify({ pickup_id: pickupId, listing_id: pickup.listing_id }),
    ]);

    await client.query('COMMIT');

    await createNotification(
      pickup.donor_user_id,
      'Food Collected — Confirm Handover',
      `${pickup.org_name} marked "${pickup.title}" as picked up. Please confirm handover to complete the donation.`,
      'info'
    );

    res.json({ message: 'Marked as picked up', pickup_id: pickupId });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
});

// DONOR: confirm handover is complete
router.patch('/:id/complete', authenticate, requireRole('donor'), async (req, res) => {
  const pickupId = parseInt(req.params.id, 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const found = await client.query(
      `SELECT p.id, p.status, p.listing_id, l.quantity, l.unit, l.title, n.user_id AS ngo_user_id, d.business_name
       FROM pickups p
       JOIN food_listings l ON l.id = p.listing_id
       JOIN donors d ON d.id = l.donor_id
       JOIN ngos n ON n.id = p.ngo_id
       WHERE p.id = $1 AND d.user_id = $2
       FOR UPDATE OF p`,
      [pickupId, req.user.id]
    );
    const pickup = found.rows[0];
    if (!pickup) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Pickup not found' });
    }
    if (pickup.status !== 'picked_up') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: `Pickup must be picked up by the NGO first (currently ${pickup.status})` });
    }

    await client.query("UPDATE pickups SET status = 'completed', completed_at = NOW() WHERE id = $1", [pickupId]);
    await client.query("UPDATE food_listings SET status = 'completed' WHERE id = $1", [pickup.listing_id]);
    await client.query('INSERT INTO events (event_type, user_id, payload) VALUES ($1, $2, $3)', [
      'pickup_completed',
      req.user.id,
      JSON.stringify({ pickup_id: pickupId, listing_id: pickup.listing_id, quantity: pickup.quantity }),
    ]);

    await client.query('COMMIT');

    await createNotification(
      pickup.ngo_user_id,
      'Donation Handover Confirmed!',
      `${pickup.business_name} confirmed handover of "${pickup.title}" (${pickup.quantity} ${pickup.unit}). Thank you for fighting food waste!`,
      'success'
    );

    res.json({ message: 'Pickup completed', pickup_id: pickupId, meals_rescued: pickup.quantity });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
});

module.exports = router;
