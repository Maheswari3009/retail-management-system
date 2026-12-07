import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, 'retail.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');
const SEED_PATH = path.join(__dirname, 'seed.sql');

// Delete old database if it exists to ensure a clean start
if (fs.existsSync(DB_PATH)) {
  fs.unlinkSync(DB_PATH);
  console.log('Existing database deleted.');
}

const db = new DatabaseSync(DB_PATH);

try {
  // Execute schema creation
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);
  console.log('Database tables created successfully.');

  // Seed Users with hashed passwords
  const owner1Password = 'Owner@123';
  const workerPassword = 'Worker@123';

  const owner1Hash = bcrypt.hashSync(owner1Password, 10);
  const workerHash = bcrypt.hashSync(workerPassword, 10);

  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, username, password_hash, role, shop_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  // Execute base seeding (shop details and products)
  const seedSql = fs.readFileSync(SEED_PATH, 'utf8');
  db.exec(seedSql);
  console.log('Static seed data inserted.');

  // Owner 1 (Jane Owner - Evergreen) owns Branch 1, 2, 3. Default active branch = 1
  insertUser.run(1, 'Jane Owner (Evergreen)', 'owner@shop.com', null, owner1Hash, 'owner', 1);
  // Workers for Evergreen branches
  insertUser.run(2, 'John Worker (Downtown)', null, 'worker', workerHash, 'worker', 1);
  insertUser.run(3, 'Sarah Worker (Bellevue)', null, 'sarah_worker', workerHash, 'worker', 2);

  // Owner 2 (Marc Owner - Sparkle) owns Branch 4, 5. Default active branch = 4
  insertUser.run(4, 'Marc Owner (Sparkle)', 'owner2@shop.com', null, owner1Hash, 'owner', 4);
  insertUser.run(5, 'Maya Worker (Bandra)', null, 'worker2', workerHash, 'worker', 4);
  console.log('Seeded Owner and Worker users for all branches.');

  // Link owner_id to shop_details
  db.prepare('UPDATE shop_details SET owner_id = 1 WHERE id IN (1, 2, 3)').run();
  db.prepare('UPDATE shop_details SET owner_id = 4 WHERE id IN (4, 5)').run();

  // Add sample sales so graphs and profits show data across months
  const insertSale = db.prepare(`
    INSERT INTO sales (product_id, quantity_sold, sale_price, sold_by_user_id, sale_date)
    VALUES (?, ?, ?, ?, datetime('now', ?))
  `);

  // Branch 1 sales
  insertSale.run(1, 8, 120.00, 2, '-1 days');
  insertSale.run(1, 12, 120.00, 2, '-15 days');
  insertSale.run(4, 5, 320.00, 2, '-2 days');
  insertSale.run(5, 7, 380.00, 2, '-30 days');

  // Branch 2 sales
  insertSale.run(6, 10, 90.00, 3, '-1 days');
  insertSale.run(9, 4, 310.00, 3, '-5 days');

  // Branch 3 sales
  insertSale.run(12, 15, 110.00, 2, '-1 days');

  // Auto-generate notifications for any seeded products already low on stock
  const lowStockProducts = db.prepare(`
    SELECT p.id, p.name, p.quantity_in_stock, p.low_stock_threshold, p.shop_id, s.branch_name, s.shop_name 
    FROM products p
    JOIN shop_details s ON p.shop_id = s.id
    WHERE p.quantity_in_stock < p.low_stock_threshold
  `).all();

  const insertNotification = db.prepare(`
    INSERT INTO notifications (product_id, message, is_read)
    VALUES (?, ?, 0)
  `);

  for (const product of lowStockProducts) {
    const message = `Low stock alert: "${product.name}" has only ${product.quantity_in_stock} items remaining at ${product.branch_name} (threshold: ${product.low_stock_threshold}).`;
    insertNotification.run(product.id, message);
  }
  console.log(`Generated ${lowStockProducts.length} initial low-stock notifications across all branches.`);

  console.log('Database seeding completed successfully.');
} catch (error) {
  console.error('Error during database seeding:', error);
  process.exit(1);
}
