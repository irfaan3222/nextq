CREATE TABLE IF NOT EXISTS stores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  location TEXT DEFAULT '',
  low_stock_threshold INTEGER DEFAULT 5,
  is_active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  category_name TEXT NOT NULL,
  selling_price REAL NOT NULL,
  description TEXT DEFAULT '',
  color TEXT DEFAULT 'Black',
  image_url TEXT DEFAULT '',
  is_active INTEGER DEFAULT 1,
  popular INTEGER DEFAULT 0,
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inventory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  size TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  UNIQUE (product_id, size)
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inventory_id INTEGER NOT NULL,
  previous_quantity INTEGER NOT NULL,
  new_quantity INTEGER NOT NULL,
  quantity_change INTEGER NOT NULL,
  reason TEXT DEFAULT 'Manual adjustment',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inventory_id) REFERENCES inventory(id) ON DELETE CASCADE
);

INSERT OR IGNORE INTO stores (id, slug, name, location) VALUES (1, 'urban-threads', 'Urban Threads', 'Manjeri');

INSERT OR IGNORE INTO products (id, store_id, name, category_name, selling_price, color, image_url, is_active, popular) VALUES
  (1, 1, 'Stripe Oxford Shirt', 'Shirts', 1899, 'Beige/Charcoal', '/assets/products/shirt-stripe-oxford.jpg', 1, 1),
  (2, 1, 'Utility Overshirt', 'Shirts', 2199, 'Dark Brown', '/assets/products/shirt-utility-overshirt.jpg', 1, 2),
  (3, 1, 'Baggy Denim Pants', 'Pants', 2299, 'Light Wash', '/assets/products/pants-baggy-denim.jpg', 1, 3),
  (4, 1, 'Cargo Pants', 'Pants', 2199, 'Charcoal', '/assets/products/pants-cargo.jpg', 1, 4);

INSERT OR IGNORE INTO inventory (product_id, size, quantity) VALUES
  (1, 'S', 4), (1, 'M', 6), (1, 'L', 2), (1, 'XL', 0), (1, 'XXL', 3), (1, 'XXXL', 0),
  (2, 'S', 3), (2, 'M', 5), (2, 'L', 4), (2, 'XL', 5), (2, 'XXL', 2), (2, 'XXXL', 1),
  (3, 'S', 2), (3, 'M', 4), (3, 'L', 6), (3, 'XL', 3), (3, 'XXL', 1), (3, 'XXXL', 0),
  (4, 'S', 0), (4, 'M', 5), (4, 'L', 7), (4, 'XL', 4), (4, 'XXL', 2), (4, 'XXXL', 2);
