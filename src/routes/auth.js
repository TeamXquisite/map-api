const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const router = express.Router();

router.post('/signup', async (req, res) => {
  // 1. X-RAY: What data did the frontend actually send?
  console.log('--- NEW SIGNUP ATTEMPT ---');
  console.log('Payload Received:', req.body);

  const { email, username, password } = req.body;

  try {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const { rows } = await db.query(
      `INSERT INTO users (email, username, password_hash) 
       VALUES ($1, $2, $3) RETURNING id, username, membership_tier`,
      [email, username, passwordHash]
    );

    const token = jwt.sign(
      { userId: rows[0].id, tier: rows[0].membership_tier }, 
      process.env.JWT_SECRET || 'super_secret_dev_key', 
      { expiresIn: '7d' }
    );

    res.json({ token, user: rows[0] });
  } catch (error) {
    // 2. X-RAY: What actually broke?
    console.error('🔥 CRITICAL AUTH ERROR:', error); 
    res.status(400).json({ error: 'Email or username already exists.' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    if (rows.length === 0) return res.status(401).json({ error: 'Invalid credentials.' });

    const user = rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) return res.status(401).json({ error: 'Invalid credentials.' });

    const token = jwt.sign(
      { userId: user.id, tier: user.membership_tier }, 
      process.env.JWT_SECRET || 'super_secret_dev_key', 
      { expiresIn: '7d' }
    );

    res.json({ 
      token, 
      user: { id: user.id, username: user.username, membership_tier: user.membership_tier } 
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error during login.' });
  }
});

module.exports = router;