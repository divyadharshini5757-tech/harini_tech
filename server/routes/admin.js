const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

// GET /api/admin/ngos/pending - list unverified NGOs
router.get('/ngos/pending', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT n.id, n.user_id, n.org_name, n.registration_no, n.address,
              n.capacity_meals, n.verified, n.phone, u.name, u.email
       FROM ngos n
       JOIN users u ON u.id = n.user_id
       WHERE n.verified = false
       ORDER BY n.id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load pending NGOs' });
  }
});

// PATCH /api/admin/ngos/:id/verify - verify an NGO
router.patch('/ngos/:id/verify', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE ngos
       SET verified = true
       WHERE id = $1
       RETURNING *`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'NGO not found' });
    }
    res.json({ message: 'NGO verified', ngo: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to verify NGO' });
  }
});

module.exports = router;