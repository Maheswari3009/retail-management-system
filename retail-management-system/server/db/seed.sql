-- Seed Branches for Owner 1 (Evergreen Grocery & Co.)
INSERT INTO shop_details (id, shop_name, branch_name, address, contact, tax_id, hours)
VALUES 
(
    1,
    'Evergreen Grocery & Co.',
    'Downtown Flagship',
    '123 Fresh Market Way, Seattle, WA 98101',
    '+1 (206) 555-0199',
    'TX-987654321-A',
    '8:00 AM - 10:00 PM'
),
(
    2,
    'Evergreen Grocery & Co.',
    'Bellevue Uptown',
    '789 Bellevue Square, Bellevue, WA 98004',
    '+1 (425) 555-0244',
    'TX-987654321-B',
    '9:00 AM - 9:00 PM'
),
(
    3,
    'Evergreen Grocery & Co.',
    'Waterfront Express',
    '55 Pike Place, Waterfront, WA 98101',
    '+1 (206) 555-0377',
    'TX-987654321-C',
    '7:00 AM - 11:00 PM'
);

-- Seed Branches for Owner 2 (Sparkle Retailers)
INSERT INTO shop_details (id, shop_name, branch_name, address, contact, tax_id, hours)
VALUES 
(
    4,
    'Sparkle Retailers',
    'Bandra Main',
    '456 High Street, Bandra West, Mumbai 400050',
    '+91 22 5550 1488',
    'GSTIN-27AAAAA1111A1Z1',
    '10:00 AM - 9:00 PM'
),
(
    5,
    'Sparkle Retailers',
    'Andheri Hub',
    '102 Linking Road, Andheri West, Mumbai 400058',
    '+91 22 5550 2933',
    'GSTIN-27AAAAA1111A2Z2',
    '10:00 AM - 10:00 PM'
);

-- Seed Products for Branch 1 (Evergreen Grocery - Downtown Flagship)
INSERT INTO products (name, category, cost_price, selling_price, quantity_in_stock, low_stock_threshold, shop_id)
VALUES 
('Organic Gala Apples', 'Fruits', 45.00, 120.00, 45, 10, 1),
('Premium Avocado', 'Vegetables', 80.00, 220.00, 3, 5, 1),          -- LOW STOCK (3 < 5)
('Whole Milk 1 Gallon', 'Dairy', 140.00, 280.00, 2, 5, 1),          -- LOW STOCK (2 < 5)
('Artisanal Sourdough Bread', 'Bakery', 110.00, 320.00, 12, 5, 1),
('Greek Plain Yogurt 1kg', 'Dairy', 160.00, 380.00, 22, 5, 1);

-- Seed Products for Branch 2 (Evergreen Grocery - Bellevue Uptown)
INSERT INTO products (name, category, cost_price, selling_price, quantity_in_stock, low_stock_threshold, shop_id)
VALUES 
('Organic Bananas Bunch', 'Fruits', 35.00, 90.00, 30, 8, 2),
('Barista Oat Milk 1L', 'Dairy', 130.00, 290.00, 1, 5, 2),          -- LOW STOCK (1 < 5)
('Cold Pressed Orange Juice', 'Beverages', 90.00, 210.00, 4, 6, 2),  -- LOW STOCK (4 < 6)
('Gluten-Free Bagels 4pk', 'Bakery', 125.00, 310.00, 14, 5, 2),
('Chia Seeds 500g', 'Pantry', 180.00, 420.00, 18, 5, 2);

-- Seed Products for Branch 3 (Evergreen Grocery - Waterfront Express)
INSERT INTO products (name, category, cost_price, selling_price, quantity_in_stock, low_stock_threshold, shop_id)
VALUES 
('Seattle Dark Roast Coffee 250g', 'Beverages', 260.00, 650.00, 2, 5, 3), -- LOW STOCK (2 < 5)
('Fresh Butter Croissant', 'Bakery', 45.00, 110.00, 8, 5, 3),
('Sparkling Lime Water 500ml', 'Beverages', 30.00, 85.00, 35, 10, 3),
('Protein Energy Bar', 'Snacks', 60.00, 160.00, 40, 10, 3);

-- Seed Products for Branch 4 (Sparkle Retailers - Bandra Main)
INSERT INTO products (name, category, cost_price, selling_price, quantity_in_stock, low_stock_threshold, shop_id)
VALUES 
('Dark Roast Coffee 500g', 'Beverages', 280.00, 680.00, 18, 5, 4),
('Gluten-Free Oats 1kg', 'Pantry', 140.00, 340.00, 8, 4, 4),
('Raw Almond Butter 400g', 'Pantry', 310.00, 750.00, 2, 5, 4),       -- LOW STOCK (2 < 5)
('Organic Green Tea 20ct', 'Beverages', 95.00, 240.00, 4, 5, 4),       -- LOW STOCK (4 < 5)
('Sea Salt Crackers 200g', 'Snacks', 65.00, 180.00, 35, 5, 4);

-- Seed Products for Branch 5 (Sparkle Retailers - Andheri Hub)
INSERT INTO products (name, category, cost_price, selling_price, quantity_in_stock, low_stock_threshold, shop_id)
VALUES 
('Matcha Green Tea Powder 100g', 'Beverages', 350.00, 850.00, 3, 5, 5), -- LOW STOCK (3 < 5)
('Organic Honey 500g', 'Pantry', 220.00, 520.00, 12, 5, 5);
