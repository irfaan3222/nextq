import { SIZES, fail, json, all, first, run, stmt, paise, whole, text, sizeOf, today, isDay, settings, setSetting } from './util.js';
import { hashPassword, checkPassword, randomHex, sha256 } from './auth.js';
import { resolveCode } from './sales.js';
import { ingest } from './integrations.js';

async function report(db, url) {
  const to = isDay(url.searchParams.get('to')) ? url.searchParams.get('to') : today();
  const from = isDay(url.searchParams.get('from')) ? url.searchParams.get('from') : to.slice(0, 8) + '01';
  const cfg = await settings(db);
  const sign = `CASE s.kind WHEN 'sale' THEN 1 ELSE -1 END`;
  const lines = `FROM sale_items i JOIN sales s ON s.id = i.sale_id`;
  const sums = `COALESCE(SUM(${sign} * i.qty),0) units, COALESCE(SUM(${sign} * i.gross),0) sales,
    COALESCE(SUM(${sign} * i.tax),0) tax, COALESCE(SUM(${sign} * i.cost),0) cogs, COALESCE(SUM(${sign} * i.discount),0) discount`;

  const totals = await first(db, `SELECT ${sums}, COUNT(DISTINCT CASE s.kind WHEN 'sale' THEN s.id END) bills ${lines} WHERE s.day BETWEEN ? AND ?`, from, to);
  const todayTotals = await first(db, `SELECT ${sums}, COUNT(DISTINCT CASE s.kind WHEN 'sale' THEN s.id END) bills ${lines} WHERE s.day = ?`, today());
  const daily = await all(db, `SELECT s.day, ${sums} ${lines} WHERE s.day BETWEEN ? AND ? GROUP BY s.day ORDER BY s.day`, from, to);
  const expenses = await all(db, 'SELECT category, SUM(amount) amount FROM expenses WHERE day BETWEEN ? AND ? GROUP BY category ORDER BY amount DESC', from, to);
  const purchases = await first(db, 'SELECT COALESCE(SUM(total),0) total, COUNT(*) n FROM purchases WHERE day BETWEEN ? AND ?', from, to);
  const payments = await all(db, `SELECT CASE WHEN s.source = 'counter' THEN s.payment ELSE s.source END method, SUM(${sign} * i.gross) amount ${lines} WHERE s.day BETWEEN ? AND ? GROUP BY method ORDER BY amount DESC`, from, to);
  const staff = await all(db, `SELECT s.user, ${sums}, COUNT(DISTINCT s.id) bills ${lines} WHERE s.source = 'counter' AND s.day BETWEEN ? AND ? GROUP BY s.user ORDER BY sales DESC`, from, to);
  const sizesSold = await all(db, `SELECT i.size, SUM(${sign} * i.qty) units ${lines} WHERE s.day BETWEEN ? AND ? GROUP BY i.size`, from, to);

  const products = await all(db, 'SELECT id, sku, name, category, image, price, cost, active, created_day FROM products');
  const index = (rows) => new Map(rows.map((r) => [r.product_id, r]));
  const period = index(await all(db, `SELECT i.product_id, ${sums} ${lines} WHERE s.day BETWEEN ? AND ? GROUP BY i.product_id`, from, to));
  const recent = index(await all(db, `SELECT i.product_id, SUM(${sign} * i.qty) units ${lines} WHERE s.day > ? GROUP BY i.product_id`, today(-30)));
  const lastSold = index(await all(db, `SELECT i.product_id, MAX(s.day) day ${lines} WHERE s.kind = 'sale' GROUP BY i.product_id`));
  const likes = index(await all(db, 'SELECT product_id, COUNT(*) total, SUM(day > ?) week FROM likes GROUP BY product_id', today(-7)));
  const likeSizes = await all(db, `SELECT product_id, size, COUNT(*) n FROM likes WHERE size != '' GROUP BY product_id, size`);
  const stock = await all(db, 'SELECT product_id, size, qty FROM stock');

  const rows = products.map((p) => {
    const st = Object.fromEntries(SIZES.map((s) => [s, 0]));
    for (const r of stock) if (r.product_id === p.id) st[r.size] = r.qty;
    const units = Object.values(st).reduce((a, b) => a + b, 0);
    const sold = period.get(p.id);
    const wanted = Object.fromEntries(likeSizes.filter((l) => l.product_id === p.id).map((l) => [l.size, l.n]));
    const last = lastSold.get(p.id)?.day || null;
    return {
      id: p.id, sku: p.sku, name: p.name, category: p.category, image: p.image, price: p.price, cost: p.cost, active: p.active,
      stock: st, units,
      soldUnits: sold?.units || 0, sales: sold?.sales || 0, profit: sold ? sold.sales - sold.tax - sold.cogs : 0,
      sold30: recent.get(p.id)?.units || 0,
      likes: likes.get(p.id)?.total || 0, likesWeek: likes.get(p.id)?.week || 0, wanted,
      missing: SIZES.filter((s) => wanted[s] && !st[s]),
      lastSold: last,
    };
  });

  const revenue = totals.sales - totals.tax;
  const expenseTotal = expenses.reduce((a, e) => a + e.amount, 0);
  const low = Number(cfg.low_stock);
  const deadBefore = today(-Number(cfg.dead_days));
  const created = new Map(products.map((p) => [p.id, p.created_day]));

  return json({
    from, to,
    totals: { ...totals, revenue, gross: revenue - totals.cogs, expenses: expenseTotal, net: revenue - totals.cogs - expenseTotal },
    today: { ...todayTotals, gross: todayTotals.sales - todayTotals.tax - todayTotals.cogs },
    daily, expenses, purchases, payments, staff, sizesSold,
    stockValue: {
      cost: rows.reduce((a, r) => a + r.units * r.cost, 0),
      retail: rows.reduce((a, r) => a + r.units * r.price, 0),
      noCost: rows.filter((r) => r.units && !r.cost).length,
    },
    products: rows,
    demand: rows.filter((r) => r.likes).sort((a, b) => b.likes - a.likes || b.sold30 - a.sold30),
    // Reorder: selling or liked, and about to run out (under two weeks of cover, or few pieces left).
    reorder: rows.filter((r) => r.active && (r.sold30 > 0 || r.likes > 0))
      .map((r) => ({ ...r, daysLeft: r.sold30 > 0 ? Math.floor(r.units / (r.sold30 / 30)) : null }))
      .filter((r) => r.units <= low * 2 || (r.daysLeft !== null && r.daysLeft <= 14) || r.missing.length),
    dead: rows.filter((r) => r.units && (r.lastSold || created.get(r.id)) <= deadBefore).sort((a, b) => b.units * b.cost - a.units * a.cost),
    settings: { low_stock: low, dead_days: Number(cfg.dead_days) },
  });
}

async function addPurchase(db, user, body) {
  const supplier = text(body.supplier, 80, 'Supplier', true);
  const day = isDay(body.day) ? body.day : today();
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 200) fail(400, 'Add at least one item.');
  const items = body.items.map((i) => ({
    productId: whole(i.productId, 'Product', 1), size: sizeOf(i.size),
    qty: whole(i.qty, 'Quantity', 1), cost: paise(i.unitCost, 'Cost per piece'),
  }));
  const batch = [];
  const byProduct = new Map();
  for (const i of items) {
    const t = byProduct.get(i.productId) || { qty: 0, value: 0 };
    t.qty += i.qty; t.value += i.qty * i.cost;
    byProduct.set(i.productId, t);
  }
  for (const [id, t] of byProduct) {
    const p = await first(db, 'SELECT cost, (SELECT COALESCE(SUM(qty),0) FROM stock WHERE product_id = products.id) units FROM products WHERE id = ?', id);
    if (!p) fail(404, 'Product not found.');
    // Weighted average cost. If no cost was ever entered, use this purchase's cost.
    const cost = p.cost ? Math.round((p.units * p.cost + t.value) / (p.units + t.qty)) : Math.round(t.value / t.qty);
    batch.push(stmt(db, 'UPDATE products SET cost = ? WHERE id = ?', cost, id));
  }
  const total = items.reduce((a, i) => a + i.qty * i.cost, 0);
  const inserted = await run(db, 'INSERT INTO purchases (day, supplier, invoice, total, user) VALUES (?, ?, ?, ?, ?)',
    day, supplier, text(body.invoice, 60, 'Invoice'), total, user.username);
  const pid = inserted.meta.last_row_id;
  for (const i of items) {
    batch.push(stmt(db, 'INSERT INTO purchase_items (purchase_id, product_id, size, qty, unit_cost) VALUES (?, ?, ?, ?, ?)', pid, i.productId, i.size, i.qty, i.cost));
    batch.push(stmt(db, 'INSERT INTO stock (product_id, size, qty) VALUES (?, ?, ?) ON CONFLICT(product_id, size) DO UPDATE SET qty = qty + excluded.qty', i.productId, i.size, i.qty));
    batch.push(stmt(db, 'INSERT INTO movements (product_id, size, change, reason, user) VALUES (?, ?, ?, ?, ?)', i.productId, i.size, i.qty, `Purchase · ${supplier}`, user.username));
  }
  try { await db.batch(batch); }
  catch (e) { await run(db, 'DELETE FROM purchases WHERE id = ?', pid); throw e; }
  return json({ id: pid, total }, 201);
}

export async function handleAdmin(db, request, url, parts, user, body) {
  const [resource, id] = parts;
  const method = request.method;

  if (resource === 'report' && method === 'GET') return report(db, url);

  if (resource === 'purchases') {
    if (method === 'GET') return json(await all(db, `SELECT p.*, (SELECT COALESCE(SUM(qty),0) FROM purchase_items WHERE purchase_id = p.id) pieces FROM purchases p ORDER BY day DESC, id DESC LIMIT 100`));
    if (method === 'POST') return addPurchase(db, user, body);
  }

  if (resource === 'expenses') {
    if (method === 'GET') return json(await all(db, 'SELECT * FROM expenses ORDER BY day DESC, id DESC LIMIT 200'));
    if (method === 'POST') {
      const amount = paise(body.amount);
      if (!amount) fail(400, 'Enter an amount above 0.');
      await run(db, 'INSERT INTO expenses (day, category, amount, note, user) VALUES (?, ?, ?, ?, ?)',
        isDay(body.day) ? body.day : today(), text(body.category, 40, 'Category', true), amount, text(body.note, 200, 'Note'), user.username);
      return json({ ok: true }, 201);
    }
    if (method === 'DELETE') { await run(db, 'DELETE FROM expenses WHERE id = ?', Number(id)); return json({ ok: true }); }
  }

  if (resource === 'users') {
    if (method === 'GET') return json(await all(db, 'SELECT id, username, name, role, active FROM users ORDER BY id'));
    if (method === 'POST') {
      const username = text(body.username, 40, 'Username', true).toLowerCase();
      if (!/^[a-z0-9._-]{3,}$/.test(username)) fail(400, 'Username: 3+ letters, numbers, dot, dash or underscore.');
      if (await first(db, 'SELECT 1 FROM users WHERE username = ?', username)) fail(409, 'That username is taken.');
      const salt = randomHex(16);
      await run(db, 'INSERT INTO users (username, name, role, pass_hash, salt) VALUES (?, ?, ?, ?, ?)',
        username, text(body.name, 60, 'Name', true), body.role === 'admin' ? 'admin' : 'employee', await hashPassword(checkPassword(body.password), salt), salt);
      return json({ ok: true }, 201);
    }
    if (method === 'PATCH') {
      const target = await first(db, 'SELECT * FROM users WHERE id = ?', Number(id));
      if (!target) fail(404, 'User not found.');
      if (body.active !== undefined) {
        if (target.id === user.id) fail(400, 'You cannot disable your own account.');
        await run(db, 'UPDATE users SET active = ? WHERE id = ?', body.active ? 1 : 0, target.id);
      }
      if (body.password !== undefined) {
        const salt = randomHex(16);
        await run(db, 'UPDATE users SET pass_hash = ?, salt = ? WHERE id = ?', await hashPassword(checkPassword(body.password), salt), salt, target.id);
      }
      if (target.id !== user.id) await run(db, 'DELETE FROM sessions WHERE user_id = ?', target.id);
      return json({ ok: true });
    }
  }

  if (resource === 'settings') {
    const view = async () => {
      const c = await settings(db);
      return json({ gst_registered: c.gst_registered === '1', low_stock: Number(c.low_stock), max_discount: Number(c.max_discount), dead_days: Number(c.dead_days), has_api_key: !!c.api_key_hash, has_zoho_secret: !!c.zoho_secret });
    };
    if (method === 'GET') return view();
    if (method === 'PATCH') {
      if (body.gst_registered !== undefined) await setSetting(db, 'gst_registered', body.gst_registered ? '1' : '0');
      for (const k of ['low_stock', 'max_discount', 'dead_days']) {
        if (body[k] !== undefined) await setSetting(db, k, Math.min(whole(body[k], k), k === 'max_discount' ? 100 : 3650));
      }
      if (body.zoho_secret !== undefined) {
        const s = String(body.zoho_secret);
        if (s && !/^[A-Za-z0-9]{12,50}$/.test(s)) fail(400, 'Zoho secret must be 12–50 letters and numbers.');
        await setSetting(db, 'zoho_secret', s);
      }
      return view();
    }
  }

  if (resource === 'api-key' && method === 'POST') {
    const key = 'ut_' + randomHex(24);
    await setSetting(db, 'api_key_hash', await sha256(key));
    return json({ key }, 201);
  }

  if (resource === 'unmatched') {
    if (method === 'GET') return json(await all(db, 'SELECT code, source, SUM(qty) qty, COUNT(*) bills, MAX(day) day FROM unmatched GROUP BY code, source ORDER BY day DESC'));
    if (method === 'POST') {
      const productId = whole(body.productId, 'Product', 1);
      if (!(await first(db, 'SELECT 1 FROM products WHERE id = ?', productId))) fail(404, 'Product not found.');
      return json({ applied: await resolveCode(db, text(body.code, 130, 'Code', true), productId, sizeOf(body.size), user.username) });
    }
  }

  if (resource === 'import' && method === 'POST') {
    if (!Array.isArray(body.invoices) || body.invoices.length > 100) fail(400, 'Import up to 100 invoices at a time.');
    const results = [];
    for (const inv of body.invoices) results.push(await ingest(db, { ...inv, source: 'csv' }));
    return json({ results });
  }

  return fail(404, 'Not found.');
}
