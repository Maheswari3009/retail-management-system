import express from 'express';
import db from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

// @route   POST /api/sales
// @desc    Record a new sale, decrement inventory, check & trigger low-stock notification. Isolated by shop_id.
// @access  Private (Worker or Owner)
router.post('/', requireAuth, (req, res) => {
  const { product_id, quantity_sold } = req.body;
  const shopId = req.user.shop_id;

  if (product_id === undefined || quantity_sold === undefined || quantity_sold <= 0) {
    return res.status(400).json({ error: 'Valid product ID and positive quantity are required.' });
  }

  // 1. Begin manual SQLite transaction to support built-in node:sqlite
  db.exec('BEGIN TRANSACTION;');

  try {
    // 2. Fetch product details and check tenancy ownership
    const product = db.prepare(`
      SELECT id, name, selling_price, quantity_in_stock, low_stock_threshold, shop_id 
      FROM products 
      WHERE id = ?
    `).get(product_id);

    if (!product) {
      db.exec('ROLLBACK;');
      return res.status(404).json({ error: 'Product not found.' });
    }

    if (product.shop_id !== shopId) {
      db.exec('ROLLBACK;');
      return res.status(403).json({ error: 'Forbidden: Access to another shop\'s inventory is denied.' });
    }

    // 3. Check stock availability
    if (product.quantity_in_stock < quantity_sold) {
      db.exec('ROLLBACK;');
      return res.status(400).json({ error: 'Insufficient inventory stock to complete this sale.' });
    }

    const newStock = product.quantity_in_stock - quantity_sold;

    // 4. Decrement stock in products table
    db.prepare(`
      UPDATE products 
      SET quantity_in_stock = ? 
      WHERE id = ? AND shop_id = ?
    `).run(newStock, product_id, shopId);

    // 5. Insert into sales table (pull selling_price from DB to prevent client tampering)
    db.prepare(`
      INSERT INTO sales (product_id, quantity_sold, sale_price, sold_by_user_id)
      VALUES (?, ?, ?, ?)
    `).run(product_id, quantity_sold, product.selling_price, req.user.id);

    // 6. Low stock threshold alert check: stock < threshold
    if (newStock < product.low_stock_threshold) {
      // Check if there is already an unread alert for this product to prevent duplicate spam
      const existingUnread = db.prepare(`
        SELECT id FROM notifications 
        WHERE product_id = ? AND is_read = 0
      `).get(product_id);

      if (!existingUnread) {
        const branchInfo = db.prepare('SELECT branch_name FROM shop_details WHERE id = ?').get(shopId);
        const branchLabel = branchInfo?.branch_name ? ` at ${branchInfo.branch_name}` : '';
        const message = `Low stock alert: "${product.name}" has only ${newStock} items remaining${branchLabel} (threshold: ${product.low_stock_threshold}).`;
        db.prepare(`
          INSERT INTO notifications (product_id, message, is_read) 
          VALUES (?, ?, 0)
        `).run(product_id, message);
      }
    }

    // 7. Commit the database transaction
    db.exec('COMMIT;');

    return res.status(201).json({
      message: 'Sale recorded successfully.',
      data: {
        product_id,
        product_name: product.name,
        quantity_sold,
        new_stock: newStock
      }
    });

  } catch (error) {
    // Abort transaction on any error
    db.exec('ROLLBACK;');
    console.error('Sale transaction error:', error);
    return res.status(500).json({ error: 'Internal server error while processing the sale.' });
  }
});

// @route   GET /api/sales/mine
// @desc    Get current worker's own sales history for the current day. Strip all prices and costs. Isolated by shop.
// @access  Private (Worker or Owner)
router.get('/mine', requireAuth, (req, res) => {
  const shopId = req.user.shop_id;

  try {
    // Workers only see their own sales list for today, with no price details, isolated to their shop
    const sales = db.prepare(`
      SELECT s.id, p.name AS product_name, s.quantity_sold, s.sale_date
      FROM sales s
      JOIN products p ON s.product_id = p.id
      WHERE s.sold_by_user_id = ? 
        AND p.shop_id = ?
        AND date(s.sale_date, 'localtime') = date('now', 'localtime')
      ORDER BY s.sale_date DESC
    `).all(req.user.id, shopId);

    return res.json(sales);
  } catch (error) {
    console.error('Error fetching personal sales:', error);
    return res.status(500).json({ error: 'Internal server error fetching your sales history.' });
  }
});

// @route   GET /api/sales/summary
// @desc    Get aggregated profit and unit sales (day, week, month) & trend data for charts. Isolated by shop_id or branch_id.
// @access  Private (Owner)
router.get('/summary', requireAuth, requireRole('owner'), (req, res) => {
  const { period, branch_id } = req.query;
  const requestedBranchId = branch_id ? parseInt(branch_id, 10) : req.user.shop_id;

  // Verify branch ownership
  const branch = db.prepare(`
    SELECT id FROM shop_details 
    WHERE id = ? AND (owner_id = ? OR id = ?)
  `).get(requestedBranchId, req.user.id, req.user.shop_id);

  const shopId = branch ? requestedBranchId : req.user.shop_id;

  try {
    // If a specific period is requested, return just that period's profit & units
    if (period) {
      let query = '';
      if (period === 'day') {
        query = `
          SELECT 
            COALESCE(SUM(s.quantity_sold * (s.sale_price - p.cost_price)), 0) as profit,
            COALESCE(SUM(s.quantity_sold), 0) as units_sold
          FROM sales s
          JOIN products p ON s.product_id = p.id
          WHERE p.shop_id = ? AND date(s.sale_date, 'localtime') = date('now', 'localtime')
        `;
      } else if (period === 'week') {
        query = `
          SELECT 
            COALESCE(SUM(s.quantity_sold * (s.sale_price - p.cost_price)), 0) as profit,
            COALESCE(SUM(s.quantity_sold), 0) as units_sold
          FROM sales s
          JOIN products p ON s.product_id = p.id
          WHERE p.shop_id = ? AND s.sale_date >= datetime('now', '-7 days')
        `;
      } else if (period === 'month') {
        query = `
          SELECT 
            COALESCE(SUM(s.quantity_sold * (s.sale_price - p.cost_price)), 0) as profit,
            COALESCE(SUM(s.quantity_sold), 0) as units_sold
          FROM sales s
          JOIN products p ON s.product_id = p.id
          WHERE p.shop_id = ? AND strftime('%Y-%m', s.sale_date, 'localtime') = strftime('%Y-%m', 'now', 'localtime')
        `;
      } else {
        return res.status(400).json({ error: 'Invalid period parameter. Use day, week, or month.' });
      }

      const stats = db.prepare(query).get(shopId);
      return res.json(stats);
    }

    // Default dashboard response: returns stats for today, this month, and charts trend data (isolated by shopId)
    const todayStats = db.prepare(`
      SELECT 
        COALESCE(SUM(s.quantity_sold * (s.sale_price - p.cost_price)), 0) as profit,
        COALESCE(SUM(s.quantity_sold), 0) as units_sold
      FROM sales s
      JOIN products p ON s.product_id = p.id
      WHERE p.shop_id = ? AND date(s.sale_date, 'localtime') = date('now', 'localtime')
    `).get(shopId);

    const monthStats = db.prepare(`
      SELECT 
        COALESCE(SUM(s.quantity_sold * (s.sale_price - p.cost_price)), 0) as profit,
        COALESCE(SUM(s.quantity_sold), 0) as units_sold
      FROM sales s
      JOIN products p ON s.product_id = p.id
      WHERE p.shop_id = ? AND strftime('%Y-%m', s.sale_date, 'localtime') = strftime('%Y-%m', 'now', 'localtime')
    `).get(shopId);

    // Chart trend: units sold per product, per month for the last 6 months
    const rawChartData = db.prepare(`
      SELECT 
        p.name as product_name,
        strftime('%Y-%m', s.sale_date, 'localtime') as month,
        SUM(s.quantity_sold) as units_sold
      FROM sales s
      JOIN products p ON s.product_id = p.id
      WHERE p.shop_id = ? AND s.sale_date >= datetime('now', '-6 months')
      GROUP BY p.name, month
      ORDER BY month ASC
    `).all(shopId);

    // Reshape rawChartData into a format that Recharts handles cleanly:
    // [ { month: '2026-08', 'Product A': 12, 'Product B': 5 }, ... ]
    const formattedChartData = [];
    const monthMap = new Map();

    rawChartData.forEach(row => {
      if (!monthMap.has(row.month)) {
        monthMap.set(row.month, { month: row.month });
      }
      const monthObj = monthMap.get(row.month);
      monthObj[row.product_name] = row.units_sold;
    });

    monthMap.forEach(value => {
      formattedChartData.push(value);
    });

    return res.json({
      today: todayStats,
      thisMonth: monthStats,
      chartData: formattedChartData
    });
  } catch (error) {
    console.error('Error generating summary:', error);
    return res.status(500).json({ error: 'Internal server error while fetching sales summary.' });
  }
});

export default router;
