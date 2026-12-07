import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

// --- Shop Details Endpoints ---

// @route   GET /api/shop
// @desc    Get shop details for the authenticated user's shop/branch
// @access  Private (Owner & Worker)
router.get('/', requireAuth, (req, res) => {
  const { branch_id } = req.query;
  let targetShopId = req.user.shop_id;

  if (branch_id && req.user.role === 'owner') {
    const branch = db.prepare('SELECT id FROM shop_details WHERE id = ? AND (owner_id = ? OR id = ?)').get(branch_id, req.user.id, req.user.shop_id);
    if (branch) targetShopId = parseInt(branch_id, 10);
  }

  try {
    const shop = db.prepare('SELECT * FROM shop_details WHERE id = ?').get(targetShopId);
    if (!shop) {
      return res.status(404).json({ error: 'Shop details not found.' });
    }
    return res.json(shop);
  } catch (error) {
    console.error('Error fetching shop details:', error);
    return res.status(500).json({ error: 'Internal server error fetching shop details.' });
  }
});

// @route   PUT /api/shop
// @desc    Update shop details (Owner only). Isolated by owner's branches.
// @access  Private (Owner only)
router.put('/', requireAuth, requireRole('owner'), (req, res) => {
  const { branch_id, shop_name, branch_name, address, contact, tax_id, hours } = req.body;
  const targetShopId = branch_id ? parseInt(branch_id, 10) : req.user.shop_id;

  if (!shop_name || !address || !contact || !tax_id || !hours) {
    return res.status(400).json({ error: 'All shop details fields are required.' });
  }

  try {
    const branch = db.prepare('SELECT id FROM shop_details WHERE id = ? AND (owner_id = ? OR id = ?)').get(targetShopId, req.user.id, req.user.shop_id);
    if (!branch) {
      return res.status(403).json({ error: 'Forbidden: You do not have permission to update this shop.' });
    }

    db.prepare(`
      UPDATE shop_details 
      SET shop_name = ?, branch_name = COALESCE(?, branch_name), address = ?, contact = ?, tax_id = ?, hours = ?
      WHERE id = ?
    `).run(shop_name, branch_name || null, address, contact, tax_id, hours, targetShopId);

    return res.json({ message: 'Shop details updated successfully.' });
  } catch (error) {
    console.error('Error updating shop details:', error);
    return res.status(500).json({ error: 'Internal server error updating shop details.' });
  }
});


// --- Worker Management Endpoints (Owner Only) ---

// @route   GET /api/shop/workers
// @desc    Get worker accounts for owner's shops (Owner only)
// @access  Private (Owner only)
router.get('/workers', requireAuth, requireRole('owner'), (req, res) => {
  const { branch_id } = req.query;
  const ownerId = req.user.id;
  const activeShopId = req.user.shop_id;

  try {
    let workers;
    if (branch_id) {
      workers = db.prepare(`
        SELECT u.id, u.name, u.username, u.role, u.shop_id, s.branch_name, s.shop_name 
        FROM users u
        JOIN shop_details s ON u.shop_id = s.id
        WHERE u.role = 'worker' AND u.shop_id = ? AND (s.owner_id = ? OR s.id = ?)
        ORDER BY u.name ASC
      `).all(branch_id, ownerId, activeShopId);
    } else {
      workers = db.prepare(`
        SELECT u.id, u.name, u.username, u.role, u.shop_id, s.branch_name, s.shop_name 
        FROM users u
        JOIN shop_details s ON u.shop_id = s.id
        WHERE u.role = 'worker' AND (s.owner_id = ? OR s.id = ?)
        ORDER BY s.branch_name ASC, u.name ASC
      `).all(ownerId, activeShopId);
    }

    return res.json(workers);
  } catch (error) {
    console.error('Error fetching workers:', error);
    return res.status(500).json({ error: 'Internal server error fetching worker list.' });
  }
});

// @route   POST /api/shop/workers
// @desc    Create a new worker account with username and assigned branch (Owner only)
// @access  Private (Owner only)
router.post('/workers', requireAuth, requireRole('owner'), (req, res) => {
  const { name, username, password, branch_id } = req.body;
  const targetShopId = branch_id ? parseInt(branch_id, 10) : req.user.shop_id;

  if (!name || !username || !password) {
    return res.status(400).json({ error: 'Name, username, and password are required.' });
  }

  try {
    // Verify branch belongs to owner
    const branch = db.prepare('SELECT id, branch_name FROM shop_details WHERE id = ? AND (owner_id = ? OR id = ?)').get(targetShopId, req.user.id, req.user.shop_id);
    if (!branch) {
      return res.status(403).json({ error: 'Forbidden: You do not own the selected branch.' });
    }

    // Check if username already exists in the system
    const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existingUser) {
      return res.status(400).json({ error: 'A worker with this username already exists.' });
    }

    // Hash the password
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);

    // Insert new worker user
    const insert = db.prepare(`
      INSERT INTO users (name, email, username, password_hash, role, shop_id)
      VALUES (?, NULL, ?, ?, 'worker', ?)
    `);
    const result = insert.run(name, username, hash, targetShopId);

    return res.status(201).json({
      message: `Worker account created successfully for branch "${branch.branch_name || 'shop'}".`,
      worker: {
        id: result.lastInsertRowid,
        name,
        username,
        role: 'worker',
        shop_id: targetShopId,
        branch_name: branch.branch_name
      }
    });
  } catch (error) {
    console.error('Error creating worker:', error);
    return res.status(500).json({ error: 'Internal server error creating worker.' });
  }
});

// @route   DELETE /api/shop/workers/:id
// @desc    Delete a worker account (Owner only). Ownership verified across owner's branches.
// @access  Private (Owner only)
router.delete('/workers/:id', requireAuth, requireRole('owner'), (req, res) => {
  const { id } = req.params;
  const ownerId = req.user.id;
  const activeShopId = req.user.shop_id;

  try {
    // Verify worker belongs to one of owner's branches before deletion
    const worker = db.prepare(`
      SELECT u.id, u.shop_id, s.owner_id 
      FROM users u
      JOIN shop_details s ON u.shop_id = s.id
      WHERE u.id = ? AND u.role = 'worker'
    `).get(id);

    if (!worker) {
      return res.status(404).json({ error: 'Worker not found.' });
    }

    const isAuthorized = worker.owner_id === ownerId || worker.shop_id === activeShopId;
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Forbidden: Access to another shop\'s worker account is denied.' });
    }

    db.prepare('DELETE FROM users WHERE id = ? AND role = \'worker\'').run(id);

    return res.json({ message: 'Worker account deleted successfully.' });
  } catch (error) {
    console.error('Error deleting worker:', error);
    return res.status(500).json({ error: 'Internal server error deleting worker account.' });
  }
});

export default router;
