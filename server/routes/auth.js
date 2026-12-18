const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { authenticate } = require('../middleware/auth');
const { createNotification } = require('../utils/notify');

const router = express.Router();

// REGISTER
router.post('/register', async (req, res) => {
  const {
    name, email, password, role,
    business_name, business_type, cuisine, description,
    org_name, registration_no, capacity_meals,
    address, latitude, longitude, phone, dietary_pref,
  } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ message: 'Name, email, password, and role are required' });
  }
  if (!['diner', 'donor', 'ngo'].includes(role)) {
    return res.status(400).json({ message: 'Role must be diner, donor, or ngo' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const exists = await client.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
    if (exists.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash, role, phone, dietary_pref)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, email, role, phone, dietary_pref`,
      [name.trim(), email.trim().toLowerCase(), passwordHash, role, phone || null, dietary_pref || 'all']
    );
    const user = userResult.rows[0];

    if (role === 'donor') {
      await client.query(
        `INSERT INTO donors (user_id, business_name, business_type, cuisine, description, address, latitude, longitude, phone, verified)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)`,
        [
          user.id,
          business_name || name,
          business_type || 'restaurant',
          cuisine || 'Multi-cuisine',
          description || null,
          address || 'Chennai',
          latitude ?? 12.9716,
          longitude ?? 80.2206,
          phone || null,
        ]
      );
    }

    if (role === 'ngo') {
      await client.query(
        `INSERT INTO ngos (user_id, org_name, registration_no, address, latitude, longitude, capacity_meals, phone, verified)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE)`,
        [
          user.id,
          org_name || name,
          registration_no || 'PENDING-REG',
          address || 'Chennai',
          latitude ?? 12.9716,
          longitude ?? 80.2206,
          Number(capacity_meals) || 50,
          phone || null,
        ]
      );
    }

    await client.query(
      'INSERT INTO events (event_type, user_id, payload) VALUES ($1, $2, $3)',
      ['user_registered', user.id, JSON.stringify({ role })]
    );

    await client.query('COMMIT');

    const welcomeMsg =
      role === 'ngo'
        ? 'Welcome to TECHFOOD! Your NGO account is pending admin verification. Once verified, you will see priority-matched surplus food nearby.'
        : role === 'donor'
        ? 'Welcome to TECHFOOD! You can now list surplus food and coordinate safe pickups with verified NGOs.'
        : 'Welcome to TECHFOOD! Explore mood & craving-based meals, wellness bowls, and home food.';
    await createNotification(user.id, 'Welcome to TECHFOOD', welcomeMsg, 'success');

    const token = jwt.sign(
      { id: user.id, role: user.role, name: user.name, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({ message: 'Registered successfully', token, user });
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
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const result = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ message: 'Invalid email or password' });
    if (user.is_active === false) {
      return res.status(403).json({ message: 'Account has been suspended by an administrator' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ message: 'Invalid email or password' });

    const token = jwt.sign(
      { id: user.id, role: user.role, name: user.name, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        dietary_pref: user.dietary_pref,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// CURRENT USER
router.get('/me', authenticate, async (req, res) => {
  try {
    const uRes = await pool.query(
      'SELECT id, name, email, role, phone, dietary_pref, bio, is_active, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    const user = uRes.rows[0];
    if (!user) return res.status(404).json({ message: 'User not found' });

    let extra = null;
    if (user.role === 'donor') {
      const d = await pool.query('SELECT * FROM donors WHERE user_id = $1', [user.id]);
      extra = d.rows[0] || null;
    } else if (user.role === 'ngo') {
      const n = await pool.query('SELECT * FROM ngos WHERE user_id = $1', [user.id]);
      extra = n.rows[0] || null;
    }

    res.json({ ...user, profile: extra });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
