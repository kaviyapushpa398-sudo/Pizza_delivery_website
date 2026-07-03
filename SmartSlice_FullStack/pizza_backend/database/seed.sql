-- ============================================================
-- SmartSlice Pizza Delivery — Seed Data
-- File: database/seed.sql
-- Run AFTER schema.sql:  mysql -u root -p pizza_delivery_db < database/seed.sql
-- ============================================================

USE pizza_delivery_db;

-- ============================================================
-- CATEGORIES  (mirrors the existing menu filter buttons)
-- ============================================================
INSERT INTO categories (category_name) VALUES
  ('veg'),
  ('non-veg'),
  ('special');

-- ============================================================
-- PIZZAS  (identical to the PIZZAS array previously hard-coded in app.js)
-- ============================================================
INSERT INTO pizzas (category_id, pizza_name, description, image, price, size, availability, badge) VALUES
((SELECT category_id FROM categories WHERE category_name='veg'),
 'Margherita Classic',
 'The timeless Italian original — rich tomato sauce, creamy mozzarella, fresh basil and a drizzle of olive oil.',
 '🍕', 249.00, 'Small', 1, 'Bestseller'),

((SELECT category_id FROM categories WHERE category_name='non-veg'),
 'BBQ Chicken Feast',
 'Smoky BBQ sauce topped with grilled chicken, red onions, jalapeños and cheddar cheese.',
 '🍗', 399.00, 'Small', 1, '🔥 Hot'),

((SELECT category_id FROM categories WHERE category_name='veg'),
 'Veggie Supreme',
 'A garden on your plate — bell peppers, mushrooms, olives, corn, onions and double mozzarella.',
 '🥦', 329.00, 'Small', 1, NULL),

((SELECT category_id FROM categories WHERE category_name='non-veg'),
 'Pepperoni Royale',
 'Classic American style — rich tomato base loaded with premium pepperoni slices and oozy mozzarella.',
 '🍖', 379.00, 'Small', 1, 'Popular'),

((SELECT category_id FROM categories WHERE category_name='veg'),
 'Truffle Mushroom',
 'Luxurious garlic cream base with sautéed mushrooms, truffle oil, parmesan and fresh thyme.',
 '🍄', 449.00, 'Small', 1, '⭐ Special'),

((SELECT category_id FROM categories WHERE category_name='non-veg'),
 'Smoked Meat Lover',
 'Not for the faint-hearted — pepperoni, smoked chicken, bacon bits and gouda on BBQ sauce.',
 '🥩', 499.00, 'Small', 1, 'Fan Fav'),

((SELECT category_id FROM categories WHERE category_name='veg'),
 'Pesto Garden',
 'Fresh basil pesto base with cherry tomatoes, artichokes, sun-dried tomatoes and feta cheese.',
 '🌿', 369.00, 'Small', 1, 'New'),

((SELECT category_id FROM categories WHERE category_name='special'),
 'Spicy Tikka',
 'Desi twist! Tikka-marinated chicken, onion, capsicum, green chillies on a tangy tikka sauce.',
 '🌶️', 419.00, 'Small', 1, '🌶️ Extra Hot');

-- ============================================================
-- USERS
-- Passwords below are pre-hashed with werkzeug (pbkdf2:sha256).
-- Plaintext for testing:
--   Admin login  -> admin@smartslice.com   / Admin@123
--   Demo login   -> demo@smartslice.com    / demo123
-- ============================================================
INSERT INTO users (full_name, email, phone, password, address, role) VALUES
('Site Admin', 'admin@smartslice.com', '+919999900000',
 'pbkdf2:sha256:1000000$1P5Zbwam9MEe77I1$b6296a35439fb1320f2b19f8f941e670c911577e3904ebb02a024539516c60e2',
 'SmartSlice HQ, Mumbai', 'admin'),
('Demo User', 'demo@smartslice.com', '+919999900001',
 'pbkdf2:sha256:1000000$zfIOEtoYmesPCLeI$f892d1f870d9e9e65c30eb40040095b5ffbdad23d7c42cb38ac1a50891dcf80c',
 '221B MG Road, Mumbai', 'customer');

-- Link the admin user into the admin table
INSERT INTO admin (user_id) VALUES
((SELECT user_id FROM users WHERE email='admin@smartslice.com'));
