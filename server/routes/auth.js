const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');

const router = express.Router();

// REGISTER
router.post('/register', async (req, res) => {
  const {
    name, email, password, role,
    business_name, business_type, org_name, registration_no,
    address, latitude, longitude, phone,
  } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ message: 'name, email, password and role are required' });
  }
  if (!['diner', 'donor', 'ngo'].includes(role)) {
    return res.status(400).json({ message: 'role must be diner, donor or ngo' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const exists = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (exists.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userResult = await client.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
      [name, email, passwordHash, role]
    );
    const user = userResult.rows[0];

    if (role === 'donor') {
      await client.query(
        `INSERT INTO donors (user_id, business_name, business_type, address, latitude, longitude, phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [user.id, business_name || name, business_type, address, latitude, longitude, phone]
      );
    }
    if (role === 'ngo') {
      await client.query(
        `INSERT INTO ngos (user_id, org_name, registration_no, address, latitude, longitude, phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [user.id, org_name || name, registration_no, address, latitude, longitude, phone]
      );
    }

    await client.query(
      'INSERT INTO events (event_type, user_id, payload) VALUES ($1, $2, $3)',
      ['user_registered', user.id, JSON.stringify({ role })]
    );

    await client.query('COMMIT');
    res.status(201).json({ message: 'Registered successfully', user });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'email and password are required' });
  }

  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ message: 'Invalid email or password' });

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ message: 'Invalid email or password' });

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;