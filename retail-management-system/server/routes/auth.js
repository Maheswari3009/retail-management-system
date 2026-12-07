import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-retail-key-2026';

// @route   POST /api/auth/login
// @desc    Authenticate user (email for owners, username for workers)
// @access  Public
router.post('/login', (req, res) => {
  const { identifier, password } = req.body;

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Please enter both login identifier and password.' });
  }

  try {
    let user;

    // Email-based login for Owners; Username-based login for Workers
    if (identifier.includes('@')) {
      user = db.prepare(`
        SELECT u.*, s.branch_name, s.shop_name 
        FROM users u 
        LEFT JOIN shop_details s ON u.shop_id = s.id 
        WHERE u.email = ?
      `).get(identifier);
    } else {
      user = db.prepare(`
        SELECT u.*, s.branch_name, s.shop_name 
        FROM users u 
        LEFT JOIN shop_details s ON u.shop_id = s.id 
        WHERE u.username = ?
      `).get(identifier);
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid login credentials.' });
    }

    // Verify hashed password
    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid login credentials.' });
    }

    // Sign JWT token
    const token = jwt.sign(
      { userId: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Set JWT in HTTP-Only Cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: false, // Set to true if using HTTPS in prod
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      path: '/'
    });

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        shop_id: user.shop_id,
        branch_name: user.branch_name || 'Main Branch',
        shop_name: user.shop_name || 'Retail Store'
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Internal server error during authentication.' });
  }
});

// @route   POST /api/auth/logout
// @desc    Clear auth cookies
// @access  Public
router.post('/logout', (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    path: '/'
  });
  return res.json({ message: 'Logged out successfully.' });
});

// @route   GET /api/auth/me
// @desc    Get current session status
// @access  Private
router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

export default router;
