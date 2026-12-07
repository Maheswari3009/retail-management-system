import jwt from 'jsonwebtoken';
import db from '../db/index.js';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-retail-key-2026';

export const requireAuth = (req, res, next) => {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Verify user exists and load username + shop_id + branch details
    const user = db.prepare(`
      SELECT u.id, u.name, u.email, u.username, u.role, u.shop_id, s.branch_name, s.shop_name 
      FROM users u
      LEFT JOIN shop_details s ON u.shop_id = s.id
      WHERE u.id = ?
    `).get(decoded.userId);
    
    if (!user) {
      // Clear cookie immediately if user no longer exists (deleted worker session invalidation)
      res.clearCookie('token', {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/'
      });
      return res.status(401).json({ error: 'User account has been deleted or deactivated.' });
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      role: user.role,
      shop_id: user.shop_id,
      branch_name: user.branch_name || 'Main Branch',
      shop_name: user.shop_name || 'Retail Store'
    };

    next();
  } catch (error) {
    console.error('JWT verification failed:', error.message);
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
};

export const requireRole = (role) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    
    if (req.user.role !== role) {
      return res.status(403).json({ error: `Forbidden: Access restricted to ${role} role only.` });
    }
    
    next();
  };
};
