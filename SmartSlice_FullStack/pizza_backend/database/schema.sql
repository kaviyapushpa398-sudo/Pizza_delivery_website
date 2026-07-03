-- ============================================================
-- SmartSlice Pizza Delivery — MySQL Database Schema
-- File: database/schema.sql
-- Run:  mysql -u root -p < database/schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS pizza_delivery_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE pizza_delivery_db;

-- Clean re-runs (drop in FK-safe order)
DROP TABLE IF EXISTS contact_messages;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS cart;
DROP TABLE IF EXISTS admin;
DROP TABLE IF EXISTS pizzas;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

-- ============================================================
-- 1. USERS
-- ============================================================
CREATE TABLE users (
    user_id     INT AUTO_INCREMENT PRIMARY KEY,
    full_name   VARCHAR(150)  NOT NULL,
    email       VARCHAR(150)  NOT NULL UNIQUE,
    phone       VARCHAR(20)   NULL,
    password    VARCHAR(255)  NOT NULL,          -- stored as a bcrypt/werkzeug hash, never plain text
    address     VARCHAR(255)  NULL,
    role        ENUM('customer','admin') NOT NULL DEFAULT 'customer',
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- 2. CATEGORIES
-- ============================================================
CREATE TABLE categories (
    category_id    INT AUTO_INCREMENT PRIMARY KEY,
    category_name  VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- ============================================================
-- 3. PIZZAS
-- ============================================================
CREATE TABLE pizzas (
    pizza_id     INT AUTO_INCREMENT PRIMARY KEY,
    category_id  INT NOT NULL,
    pizza_name   VARCHAR(150) NOT NULL,
    description  TEXT NULL,
    image        VARCHAR(255) NULL,              -- emoji glyph or image URL used by the existing UI
    price        DECIMAL(10,2) NOT NULL,
    size         ENUM('Small','Medium','Large') NOT NULL DEFAULT 'Medium',
    availability TINYINT(1) NOT NULL DEFAULT 1,   -- 1 = available, 0 = disabled
    badge        VARCHAR(50)  NULL,               -- e.g. "Bestseller" (matches existing card UI)
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pizza_category
        FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ============================================================
-- 4. CART
-- ============================================================
CREATE TABLE cart (
    cart_id       INT AUTO_INCREMENT PRIMARY KEY,
    user_id       INT NOT NULL,
    pizza_id      INT NOT NULL,
    quantity      INT NOT NULL DEFAULT 1,
    subtotal      DECIMAL(10,2) NOT NULL,
    customization TEXT NULL,                      -- JSON: {size, sauce, cheese, toppings[], unit_price}
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cart_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_cart_pizza
        FOREIGN KEY (pizza_id) REFERENCES pizzas(pizza_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT chk_cart_qty CHECK (quantity > 0)
) ENGINE=InnoDB;

-- ============================================================
-- 5. ORDERS
-- ============================================================
CREATE TABLE orders (
    order_id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id          INT NOT NULL,
    total_amount     DECIMAL(10,2) NOT NULL,
    order_status     ENUM('pending','preparing','baking','out-for-delivery','delivered','cancelled')
                      NOT NULL DEFAULT 'pending',
    payment_method   ENUM('card','upi','cod') NOT NULL,
    delivery_address VARCHAR(255) NOT NULL,
    delivery_name    VARCHAR(150) NULL,
    delivery_phone   VARCHAR(20)  NULL,
    order_date       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_order_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 6. ORDER_ITEMS
-- ============================================================
CREATE TABLE order_items (
    order_item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id      INT NOT NULL,
    pizza_id      INT NOT NULL,
    quantity      INT NOT NULL,
    price         DECIMAL(10,2) NOT NULL,          -- unit price captured at time of order
    customization TEXT NULL,                       -- JSON snapshot of size/sauce/cheese/toppings
    CONSTRAINT fk_orderitem_order
        FOREIGN KEY (order_id) REFERENCES orders(order_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_orderitem_pizza
        FOREIGN KEY (pizza_id) REFERENCES pizzas(pizza_id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_orderitem_qty CHECK (quantity > 0)
) ENGINE=InnoDB;

-- ============================================================
-- 7. PAYMENTS
-- ============================================================
CREATE TABLE payments (
    payment_id     INT AUTO_INCREMENT PRIMARY KEY,
    order_id       INT NOT NULL UNIQUE,
    payment_status ENUM('pending','success','failed') NOT NULL DEFAULT 'pending',
    transaction_id VARCHAR(100) NULL,
    amount         DECIMAL(10,2) NOT NULL,
    payment_date   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_payment_order
        FOREIGN KEY (order_id) REFERENCES orders(order_id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 8. ADMIN  (links a users row to elevated privileges)
-- ============================================================
CREATE TABLE admin (
    admin_id    INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT NOT NULL UNIQUE,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_admin_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 9. CONTACT_MESSAGES (optional)
-- ============================================================
CREATE TABLE contact_messages (
    message_id  INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    email       VARCHAR(150) NOT NULL,
    subject     VARCHAR(200) NULL,
    message     TEXT NOT NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- Helpful indexes
-- ============================================================
CREATE INDEX idx_pizzas_category   ON pizzas(category_id);
CREATE INDEX idx_pizzas_name       ON pizzas(pizza_name);
CREATE INDEX idx_cart_user         ON cart(user_id);
CREATE INDEX idx_orders_user       ON orders(user_id);
CREATE INDEX idx_orderitems_order  ON order_items(order_id);
