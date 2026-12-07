-- Enable foreign key support
PRAGMA foreign_keys = ON;

-- Shop Details Table
CREATE TABLE IF NOT EXISTS shop_details (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    shop_name TEXT NOT NULL,
    branch_name TEXT NOT NULL DEFAULT 'Main Branch',
    address TEXT NOT NULL,
    contact TEXT NOT NULL,
    tax_id TEXT NOT NULL,
    hours TEXT NOT NULL
);

-- Users Table
-- Only owners have unique emails (cannot have a username). 
-- Only workers have unique usernames (cannot have an email).
-- Both belong to a specific shop_id.
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE CHECK (
        (role = 'owner' AND email IS NOT NULL AND username IS NULL) OR 
        (role = 'worker' AND email IS NULL AND username IS NOT NULL)
    ),
    username TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT CHECK (role IN ('owner', 'worker')) NOT NULL,
    shop_id INTEGER REFERENCES shop_details(id) ON DELETE CASCADE NOT NULL
);

-- Products Table
-- Linked to a specific shop_id.
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    cost_price REAL NOT NULL,
    selling_price REAL NOT NULL,
    quantity_in_stock INTEGER NOT NULL,
    low_stock_threshold INTEGER DEFAULT 5,
    shop_id INTEGER REFERENCES shop_details(id) ON DELETE CASCADE NOT NULL
);

-- Sales Table
-- Links to a product, and is recorded by a user.
CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    quantity_sold INTEGER NOT NULL,
    sale_price REAL NOT NULL,
    sold_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    sale_date DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Notifications Table
-- Links to a warning alert for a product.
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
