const express = require('express');
const pool = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// Every route in this file is admin-only
router.use(authenticate, requireRole('admin'));

// List NGOs. Optional filter: /api/admin/ngos?status=pending or ?status=verified
router.get('/ngos', async (req, res) => {
  try {
    const { status } = req.query;
    let where = '';
    if (status === 'pending') where = 'WHERE n.verified = FALSE';
    else if (status === 'verified') where = 'WHERE n.verified = TRUE';

    const result = await pool.query(
      `SELECT n.id, n.org_name, n.registration_no, n.address, n.phone,
              n.capacity_meals, n.verified, u.email
       FROM ngos n
       JOIN users u ON u.id = n.user_id
       ${where}
       ORDER BY n.id`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Shared logic for approve / reject
async function setVerified(req, res, value) {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Invalid NGO id' });
  }
  try {
    const result = await pool.query(
      'UPDATE ngos SET verified = $1 WHERE id = $2 RETURNING id, org_name, verified',
      [value, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'NGO not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
}

// Approve an NGO
router.patch('/ngos/:id/verify', (req, res) => setVerified(req, res, true));

// Reject / revoke an NGO
router.patch('/ngos/:id/reject', (req, res) => setVerified(req, res, false));

module.exports = router;