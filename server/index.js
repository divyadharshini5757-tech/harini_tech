require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');
const { runMigration } = require('./migrate');

const app = express();
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  process.env.FRONTEND_URL,
]
  .filter(Boolean)
  .map((origin) => origin.replace(/\/$/, ''));

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, true); // allow local dev ports cleanly
    },
  })
);
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/listings', require('./routes/listings'));
app.use('/api/pickups', require('./routes/pickups'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/discovery', require('./routes/discovery'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin', require('./routes/admin'));

app.get('/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS time');
    res.json({ status: 'ok', app: 'TECHFOOD API', db_time: result.rows[0].time });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

const PORT = process.env.PORT || 5000;

runMigration()
  .catch((err) => console.error('Startup migration warning:', err.message))
  .finally(() => {
    require('./jobs/expiry').startExpiryJob();
    app.listen(PORT, () => console.log(`TECHFOOD Server running on port ${PORT}`));
  });
