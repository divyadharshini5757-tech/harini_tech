const pool = require('../db');

async function createNotification(userId, title, message, type = 'info') {
  if (!userId) return;
  try {
    await pool.query(
      'INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, $4)',
      [userId, title, message, type]
    );
  } catch (err) {
    console.error('Notification insert failed:', err.message);
  }
}

async function notifyVerifiedNgos(title, message, type = 'info') {
  try {
    const ngos = await pool.query('SELECT user_id FROM ngos WHERE verified = TRUE');
    for (const row of ngos.rows) {
      await createNotification(row.user_id, title, message, type);
    }
  } catch (err) {
    console.error('Bulk NGO notify failed:', err.message);
  }
}

module.exports = { createNotification, notifyVerifiedNgos };
