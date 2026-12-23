import { SIZES, HttpError, fail, json, all, first, run, stmt, paise, whole, text, sizeOf, today, settings } from '../../server/util.js';
import { currentUser, login, logout, hashPassword, checkPassword, randomHex } from '../../server/auth.js';
import { recordSale, cancelSale } from '../../server/sales.js';
import { handleIntegration } from '../../server/integrations.js';
import { handleAdmin } from '../../server/admin.js';

async function productList(db, { publicOnly, withCost }) {
  const rows = await all(db, `SELECT * FROM products ${publicOnly ? 'WHERE active = 1' : ''} ORDER BY popular, id`);
  const stock = await all(db, 'SELECT product_id, size, qty FROM stock');
  const byId = new Map(rows.map((p) => [p.id, Object.fromEntries(SIZES.map((s) => [s, 0]))]));
  for (const r of stock) if (byId.has(r.product_id)) byId.get(r.product_id)[r.size] = r.qty;
  return rows.map((p) => ({
    id: p.id, name: p.name, category: p.category, price: p.price / 100, color: p.color, description: p.description,
    image: p.image, popular: p.popular, stock: byId.get(p.id),
    ...(publicOnly ? {} : { sku: p.sku, active: !!p.active }),
    ...(withCost ? { cost: p.cost / 100 } : {}),
  }));
}

/** Validates only the fields sent. Cost is accepted from admins only. */
function productFields(body, user) {
  const f = {};
  if (body.name !== undefined) f.name = text(body.name, 80, 'Name', true);
  if (body.sku !== undefined) f.sku = text(body.sku, 40, 'SKU', true).toUpperCase();
  if (body.category !== undefined) f.category = text(body.category, 40, 'Category', true);
  if (body.price !== undefined) f.price = paise(body.price, 'Price');
  if (body.color !== undefined) f.color = text(body.color, 40, 'Colour');
  if (body.description !== undefined) f.description = text(body.description, 500, 'Description');
  if (body.active !== undefined) f.active = body.active ? 1 : 0;
  if (body.image !== undefined) {
    f.image = text(body.image, 500, 'Image');
    if (f.image && !/^(https:\/\/|\/assets\/|\/api\/images\/)[^"'<>\s]*$/.test(f.image)) fail(400, 'Image must be an https link or an uploaded photo.');
  }
  if (body.cost !== undefined) {
    if (user.role !== 'admin') fail(403, 'Only the admin can change cost price.');
    f.cost = paise(body.cost, 'Cost');
  }
  return f;
}

async function setStock(db, productId, size, qty, user, reason) {
  const old = (await first(db, 'SELECT qty FROM stock WHERE product_id = ? AND size = ?', productId, size))?.qty || 0;
  if (old === qty) return;
  await db.batch([
    stmt(db, 'INSERT INTO stock (product_id, size, qty) VALUES (?, ?, ?) ON CONFLICT(product_id, size) DO UPDATE SET qty = excluded.qty', productId, size, qty),
    stmt(db, 'INSERT INTO movements (product_id, size, change, reason, user) VALUES (?, ?, ?, ?, ?)', productId, size, qty - old, reason, user.username),
  ]);
}

async function counterSale(db, user, body) {
  const kind = body.kind === 'return' ? 'return' : 'sale';
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) fail(400, 'Add at least one item.');
  const cfg = await settings(db);
  const lines = [];
  const seen = new Set();
  for (const i of body.items) {
    const productId = whole(i.productId, 'Product', 1);
    const size = sizeOf(i.size);
    if (seen.has(`${productId}:${size}`)) fail(400, 'The same item is listed twice.');
    seen.add(`${productId}:${size}`);
    const product = await first(db, 'SELECT price, name FROM products WHERE id = ?', productId);
    if (!product) fail(404, 'Product not found.');
    const qty = whole(i.qty, 'Quantity', 1);
    const price = i.price === undefined ? product.price : paise(i.price, 'Price');
    if (user.role !== 'admin' && price < Math.round(product.price * (1 - Number(cfg.max_discount) / 100))) {
      fail(403, `Discount on ${product.name} is above your ${cfg.max_discount}% limit. Ask the admin.`);
    }
    lines.push({ productId, size, qty, price, discount: Math.max(0, product.price - price) * qty });
  }
  const ref = `${kind === 'sale' ? 'B' : 'R'}-${today().replaceAll('-', '')}-${randomHex(3).toUpperCase()}`;
  const payment = ['Cash', 'UPI', 'Card'].includes(body.payment) ? body.payment : 'Cash';
  return json(await recordSale(db, { source: 'counter', ref, kind, user: user.username, payment, strict: true, lines }), 201);
}

async function route(context) {
  const { request, env } = context;
  const db = env.DB;
  if (!db) fail(503, 'D1 database binding (DB) is not configured.');
  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const [head, id, sub] = parts;
  const method = request.method;

  // Billing software authenticates with an API key, not a login.
  if (head === 'integrations' && method === 'POST') return handleIntegration(db, request, url, id);

  // Browser writes must come from this site.
  if (method !== 'GET') {
    const origin = request.headers.get('Origin');
    if (origin && new URL(origin).host !== url.host) fail(403, 'Cross-site request blocked.');
  }
  let body = {};
  if (method === 'POST' || method === 'PATCH' || method === 'PUT') {
    const raw = await request.text();
    const limit = head === 'images' ? 5000000 : 800000;
    if (raw.length > limit) fail(413, 'Upload is too large.');
    try { body = raw ? JSON.parse(raw) : {}; } catch { fail(400, 'Body must be JSON.'); }
    if (!body || typeof body !== 'object') fail(400, 'Body must be JSON.');
  }

  // ---- public ----
  if (head === 'catalog' && method === 'GET') return json({ products: await productList(db, { publicOnly: true }) });
  if (head === 'images' && method === 'GET') {
    const img = await first(db, 'SELECT mime, data FROM images WHERE id = ?', id || '');
    if (!img) fail(404, 'Image not found.');
    return new Response(Uint8Array.from(atob(img.data), (c) => c.charCodeAt(0)), {
      headers: { 'Content-Type': img.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
    });
  }
  if (head === 'likes' && method === 'POST') {
    const visitor = String(body.visitor || '');
    if (!/^[a-f0-9-]{16,40}$/.test(visitor)) fail(400, 'Bad visitor id.');
    const productId = whole(body.productId, 'Product', 1);
    if (!(await first(db, 'SELECT 1 FROM products WHERE id = ? AND active = 1', productId))) fail(404, 'Product not found.');
    if (body.liked) {
      const n = await first(db, 'SELECT COUNT(*) n FROM likes WHERE visitor = ?', visitor);
      if (n.n >= 100) fail(429, 'Too many likes from one device.');
      const size = SIZES.includes(body.size) ? body.size : '';
      await run(db, 'INSERT INTO likes (product_id, visitor, size, day) VALUES (?, ?, ?, ?) ON CONFLICT(product_id, visitor) DO UPDATE SET size = excluded.size', productId, visitor, size, today());
    } else {
      await run(db, 'DELETE FROM likes WHERE product_id = ? AND visitor = ?', productId, visitor);
    }
    return json({ ok: true });
  }
  if (head === 'auth' && id === 'login' && method === 'POST') return login(db, request, body);
  if (head === 'auth' && id === 'logout' && method === 'POST') return logout(db, request);

  // ---- signed in ----
  const user = await currentUser(db, request);
  if (!user) fail(401, 'Please sign in.');
  const isAdmin = user.role === 'admin';

  if (head === 'auth' && id === 'me') {
    const cfg = await settings(db);
    return json({ user: { username: user.username, name: user.name, role: user.role }, maxDiscount: Number(cfg.max_discount), lowStock: Number(cfg.low_stock) });
  }
  if (head === 'auth' && id === 'password' && method === 'POST') {
    const row = await first(db, 'SELECT * FROM users WHERE id = ?', user.id);
    if ((await hashPassword(String(body.current || ''), row.salt)) !== row.pass_hash) fail(400, 'Current password is wrong.');
    const salt = randomHex(16);
    await run(db, 'UPDATE users SET pass_hash = ?, salt = ? WHERE id = ?', await hashPassword(checkPassword(body.password), salt), salt, user.id);
    return json({ ok: true });
  }

  if (head === 'admin') {
    if (!isAdmin) fail(403, 'Admin access only.');
    return handleAdmin(db, request, url, parts.slice(1), user, body);
  }

  if (head === 'products') {
    if (method === 'GET') return json({ products: await productList(db, { publicOnly: false, withCost: isAdmin }) });
    if (method === 'POST') {
      const f = productFields(body, user);
      if (!f.name || f.price === undefined) fail(400, 'Name and price are required.');
      f.sku ||= 'UT-' + randomHex(3).toUpperCase();
      f.category ||= 'Shirts';
      f.created_day = today();
      if (await first(db, 'SELECT 1 FROM products WHERE sku = ?', f.sku)) fail(409, 'That SKU is already used.');
      const keys = Object.keys(f);
      const done = await run(db, `INSERT INTO products (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`, ...keys.map((k) => f[k]));
      const newId = done.meta.last_row_id;
      for (const s of SIZES) await setStock(db, newId, s, whole(body.stock?.[s] ?? 0), user, 'Initial stock');
      return json({ id: newId }, 201);
    }
    const productId = Number(id);
    if (!(await first(db, 'SELECT 1 FROM products WHERE id = ?', productId))) fail(404, 'Product not found.');
    if (method === 'PATCH') {
      const f = productFields(body, user);
      const stock = Object.entries(body.stock || {}).map(([s, q]) => [sizeOf(s), whole(q)]);
      if (f.sku && (await first(db, 'SELECT 1 FROM products WHERE sku = ? AND id != ?', f.sku, productId))) fail(409, 'That SKU is already used.');
      const keys = Object.keys(f);
      if (keys.length) await run(db, `UPDATE products SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...keys.map((k) => f[k]), productId);
      for (const [s, q] of stock) await setStock(db, productId, s, q, user, text(body.reason, 80, 'Reason') || 'Stock edit');
      return json({ ok: true });
    }
    if (method === 'DELETE') {
      if (!isAdmin) fail(403, 'Only the admin can delete products.');
      // Keep sales and purchase history intact: products with history are hidden, not erased.
      const used = await first(db, 'SELECT EXISTS(SELECT 1 FROM sale_items WHERE product_id = ?1) + EXISTS(SELECT 1 FROM purchase_items WHERE product_id = ?1) n', productId);
      if (used.n) { await run(db, 'UPDATE products SET active = 0 WHERE id = ?', productId); return json({ hidden: true }); }
      await db.batch(['stock', 'likes', 'sku_map', 'movements'].map((t) => stmt(db, `DELETE FROM ${t} WHERE product_id = ?`, productId))
        .concat(stmt(db, 'DELETE FROM products WHERE id = ?', productId)));
      return json({ deleted: true });
    }
  }

  if (head === 'images' && method === 'POST') {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(body.dataUrl || '');
    if (!m) fail(400, 'Upload a JPG, PNG or WebP photo.');
    const key = randomHex(12);
    await run(db, 'INSERT INTO images (id, mime, data) VALUES (?, ?, ?)', key, m[1], m[2]);
    return json({ url: `/api/images/${key}` }, 201);
  }

  if (head === 'movements' && method === 'GET') {
    return json(await all(db, 'SELECT m.*, p.name FROM movements m JOIN products p ON p.id = m.product_id ORDER BY m.id DESC LIMIT 100'));
  }

  if (head === 'sales') {
    if (method === 'POST' && !id) return counterSale(db, user, body);
    if (method === 'POST' && sub === 'cancel') {
      if (!isAdmin) fail(403, 'Only the admin can cancel a bill.');
      const sale = await first(db, 'SELECT source, ref FROM sales WHERE id = ?', Number(id));
      if (!sale) fail(404, 'Bill not found.');
      return json(await cancelSale(db, sale.source, sale.ref, user.username));
    }
    if (method === 'GET') {
      // Employees see today's bills; the admin sees recent history.
      return json(await all(db, `SELECT s.id, s.source, s.ref, s.kind, s.day, s.payment, s.user, s.at,
        COALESCE(SUM(i.qty),0) pieces, COALESCE(SUM(i.gross),0) total FROM sales s LEFT JOIN sale_items i ON i.sale_id = s.id
        WHERE s.day >= ? GROUP BY s.id ORDER BY s.id DESC LIMIT 100`, isAdmin ? '' : today()));
    }
  }

  return fail(404, 'Not found.');
}

export async function onRequest(context) {
  try {
    return await route(context);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    if (/CHECK constraint/i.test(err.message)) return json({ error: 'Stock changed while saving. Please try again.' }, 409);
    console.error(err);
    return json({ error: 'Something went wrong on the server.' }, 500);
  }
}
