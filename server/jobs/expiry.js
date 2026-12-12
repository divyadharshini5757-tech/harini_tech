const cron = require('node-cron');
const pool = require('../db');

async function expireListings() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Unclaimed food that has expired
    const expired = await client.query(
      `UPDATE food_listings
       SET status = 'expired'
       WHERE status = 'listed' AND expiry_time <= NOW()
       RETURNING id, quantity`
    );

    // 2. Claimed food that was never picked up before it expired
    const missed = await client.query(
      `UPDATE pickups p
       SET status = 'no_show'
       FROM food_listings l
       WHERE p.listing_id = l.id AND p.status = 'claimed' AND l.expiry_time <= NOW()
       RETURNING p.listing_id`
    );
    if (missed.rows.length > 0) {
      await client.query(
        `UPDATE food_listings SET status = 'expired' WHERE id = ANY($1::int[])`,
        [missed.rows.map((r) => r.listing_id)]
      );
    }

    for (const row of expired.rows) {
      await client.query(
        'INSERT INTO events (event_type, payload) VALUES ($1, $2)',
        ['listing_expired', JSON.stringify({ listing_id: row.id, quantity: row.quantity })]
      );
    }
    for (const row of missed.rows) {
      await client.query(
        'INSERT INTO events (event_type, payload) VALUES ($1, $2)',
        ['pickup_no_show', JSON.stringify({ listing_id: row.listing_id })]
      );
    }

    await client.query('COMMIT');

    if (expired.rows.length || missed.rows.length) {
      console.log(`Expiry job: ${expired.rows.length} expired, ${missed.rows.length} no-show`);
    }
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Expiry job error:', err.message);
  } finally {
    client.release();
  }
}

function startExpiryJob() {
  expireListings();                          // run once at startup
  cron.schedule('* * * * *', expireListings); // then every minute
}

module.exports = { startExpiryJob };