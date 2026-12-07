import express from 'express';
import db from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

// @route   GET /api/notifications
// @desc    Retrieve low-stock notifications with branch info (unread first, then newer first).
// @access  Private (Owner only)
router.get('/', requireAuth, requireRole('owner'), (req, res) => {
  const { all_branches, branch_id } = req.query;
  const ownerId = req.user.id;
  const activeShopId = req.user.shop_id;

  try {
    let notifications;
    if (all_branches === 'true') {
      // Query across all branches owned by this owner
      notifications = db.prepare(`
        SELECT 
          n.id, 
          n.product_id, 
          n.message, 
          n.is_read, 
          n.created_at, 
          p.name as product_name,
          p.quantity_in_stock,
          p.low_stock_threshold,
          s.id as branch_id,
          s.shop_name,
          COALESCE(s.branch_name, 'Main Branch') as branch_name
        FROM notifications n
        JOIN products p ON n.product_id = p.id
        JOIN shop_details s ON p.shop_id = s.id
        WHERE s.owner_id = ? OR s.id = ?
        ORDER BY n.is_read ASC, n.created_at DESC
      `).all(ownerId, activeShopId);
    } else {
      const targetShopId = branch_id ? parseInt(branch_id, 10) : activeShopId;
      notifications = db.prepare(`
        SELECT 
          n.id, 
          n.product_id, 
          n.message, 
          n.is_read, 
          n.created_at, 
          p.name as product_name,
          p.quantity_in_stock,
          p.low_stock_threshold,
          s.id as branch_id,
          s.shop_name,
          COALESCE(s.branch_name, 'Main Branch') as branch_name
        FROM notifications n
        JOIN products p ON n.product_id = p.id
        JOIN shop_details s ON p.shop_id = s.id
        WHERE p.shop_id = ? AND (s.owner_id = ? OR s.id = ?)
        ORDER BY n.is_read ASC, n.created_at DESC
      `).all(targetShopId, ownerId, activeShopId);
    }

    return res.json(notifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return res.status(500).json({ error: 'Internal server error while fetching notifications.' });
  }
});

// @route   PATCH /api/notifications/:id/read
// @desc    Mark a notification as read (Owner only). Ownership verified across owner's branches.
// @access  Private (Owner only)
router.patch('/:id/read', requireAuth, requireRole('owner'), (req, res) => {
  const { id } = req.params;
  const ownerId = req.user.id;
  const activeShopId = req.user.shop_id;

  try {
    // Verify notification belongs to one of owner's branches
    const notif = db.prepare(`
      SELECT p.shop_id, s.owner_id 
      FROM notifications n
      JOIN products p ON n.product_id = p.id
      JOIN shop_details s ON p.shop_id = s.id
      WHERE n.id = ?
    `).get(id);

    if (!notif) {
      return res.status(404).json({ error: 'Notification not found.' });
    }

    const isAuthorized = notif.owner_id === ownerId || notif.shop_id === activeShopId;
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Forbidden: Access to another shop\'s notification alert is denied.' });
    }

    db.prepare(`
      UPDATE notifications 
      SET is_read = 1 
      WHERE id = ?
    `).run(id);

    return res.json({ message: 'Notification marked as read successfully.' });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return res.status(500).json({ error: 'Internal server error while updating notification status.' });
  }
});

export default router;
