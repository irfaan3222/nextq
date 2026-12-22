-- Run ONCE, only if this D1 database already holds the previous 4-product demo.
-- It deletes those old tables so schema.sql can create the new ones.
DROP TABLE IF EXISTS stock_movements;
DROP TABLE IF EXISTS inventory;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS stores;
