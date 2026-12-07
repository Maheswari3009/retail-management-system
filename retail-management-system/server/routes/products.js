import express from 'express';
import db from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

// @route   GET /api/products
// @desc    Retrieve all products. Owners get full details; Workers get name and stock only. Isolated by shop/branch.
// @access  Private
router.get('/', requireAuth, (req, res) => {
  const requestedBranchId = req.query.branch_id ? parseInt(req.query.branch_id, 10) : req.user.shop_id;

  try {
    if (req.user.role === 'owner') {
      // Check if branch belongs to owner
      const branch = db.prepare(`
        SELECT id FROM shop_details 
        WHERE id = ? AND (owner_id = ? OR id = ?)
      `).get(requestedBranchId, req.user.id, req.user.shop_id);

      const targetShopId = branch ? requestedBranchId : req.user.shop_id;

      const products = db.prepare(`
        SELECT id, name, category, cost_price, selling_price, quantity_in_stock, low_stock_threshold, shop_id
        FROM products
        WHERE shop_id = ?
        ORDER BY name ASC
      `).all(targetShopId);
      return res.json(products);
    } else {
      // Role is worker - strip all cost/selling price/profit fields server-side
      const products = db.prepare(`
        SELECT id, name, quantity_in_stock, shop_id 
        FROM products
        WHERE shop_id = ?
        ORDER BY name ASC
      `).all(req.user.shop_id);
      return res.json(products);
    }
  } catch (error) {
    console.error('Error fetching products:', error);
    return res.status(500).json({ error: 'Internal server error while fetching products.' });
  }
});

// @route   POST /api/products
// @desc    Create a new product (Owner only). Auto-associates with owner's active or specified branch.
// @access  Private (Owner)
router.post('/', requireAuth, requireRole('owner'), (req, res) => {
  const { name, category, cost_price, selling_price, quantity_in_stock, low_stock_threshold, branch_id } = req.body;
  const targetShopId = branch_id ? parseInt(branch_id, 10) : req.user.shop_id;

  if (!name || !category || cost_price === undefined || selling_price === undefined || quantity_in_stock === undefined) {
    return res.status(400).json({ error: 'All fields except threshold are required.' });
  }

  // Verify branch ownership
  const branch = db.prepare(`
    SELECT id, branch_name FROM shop_details 
    WHERE id = ? AND (owner_id = ? OR id = ?)
  `).get(targetShopId, req.user.id, req.user.shop_id);

  if (!branch) {
    return res.status(403).json({ error: 'Forbidden: You do not own the specified branch.' });
  }

  const threshold = low_stock_threshold !== undefined ? low_stock_threshold : 5;

  try {
    const insert = db.prepare(`
      INSERT INTO products (name, category, cost_price, selling_price, quantity_in_stock, low_stock_threshold, shop_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = insert.run(name, category, cost_price, selling_price, quantity_in_stock, threshold, targetShopId);
    
    // Check if initial stock is below threshold
    if (quantity_in_stock < threshold) {
      const msg = `Low stock alert: "${name}" has only ${quantity_in_stock} items remaining at ${branch.branch_name || 'shop'} (threshold: ${threshold}).`;
      db.prepare('INSERT INTO notifications (product_id, message, is_read) VALUES (?, ?, 0)').run(result.lastInsertRowid, msg);
    }

    return res.status(201).json({ id: result.lastInsertRowid, message: 'Product created successfully.' });
  } catch (error) {
    console.error('Error creating product:', error);
    return res.status(500).json({ error: 'Internal server error while creating product.' });
  }
});

// @route   PUT /api/products/:id
// @desc    Update/Restock product (Owner only). Checked against owner's branches.
// @access  Private (Owner)
router.put('/:id', requireAuth, requireRole('owner'), (req, res) => {
  const { id } = req.params;
  const { name, category, cost_price, selling_price, quantity_in_stock, low_stock_threshold } = req.body;

  if (!name || !category || cost_price === undefined || selling_price === undefined || quantity_in_stock === undefined) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const threshold = low_stock_threshold !== undefined ? low_stock_threshold : 5;

  try {
    // Verify product ownership to prevent cross-tenant changes
    const product = db.prepare(`
      SELECT p.*, s.owner_id, s.branch_name 
      FROM products p
      JOIN shop_details s ON p.shop_id = s.id
      WHERE p.id = ?
    `).get(id);

    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    
    const isOwner = product.owner_id === req.user.id || product.shop_id === req.user.shop_id;
    if (!isOwner) {
      return res.status(403).json({ error: 'Forbidden: Access to another shop\'s product is denied.' });
    }

    const update = db.prepare(`
      UPDATE products 
      SET name = ?, category = ?, cost_price = ?, selling_price = ?, quantity_in_stock = ?, low_stock_threshold = ?
      WHERE id = ?
    `);
    update.run(name, category, cost_price, selling_price, quantity_in_stock, threshold, id);

    // Auto-clear logic: when stock is restocked above threshold, mark related unread notifications as read.
    if (quantity_in_stock >= threshold) {
      db.prepare(`
        UPDATE notifications 
        SET is_read = 1 
        WHERE product_id = ? AND is_read = 0
      `).run(id);
    } else {
      // If stock is modified to be below threshold, ensure an alert exists
      const existingUnread = db.prepare(`
        SELECT id FROM notifications 
        WHERE product_id = ? AND is_read = 0
      `).get(id);

      if (!existingUnread) {
        const msg = `Low stock alert: "${name}" has only ${quantity_in_stock} items remaining at ${product.branch_name || 'shop'} (threshold: ${threshold}).`;
        db.prepare('INSERT INTO notifications (product_id, message, is_read) VALUES (?, ?, 0)').run(id, msg);
      }
    }

    return res.json({ message: 'Product updated successfully.' });
  } catch (error) {
    console.error('Error updating product:', error);
    return res.status(500).json({ error: 'Internal server error while updating product.' });
  }
});

export default router;
