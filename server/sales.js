// One path for every sale: shop counter, Tally, Zoho, CSV or any other software.
import { SIZES, fail, first, all, run, stmt, settings, today, isDay } from './util.js';
import { sha256 } from './auth.js';

/** GST on apparel: 5% up to ₹2,500 per piece, 18% above (rates from 22 Sep 2025). */
export function taxFor(unitPaise, qty, inclusive, registered) {
  if (!registered) return { gross: unitPaise * qty, tax: 0 };
  const rate = (inclusive ? unitPaise > 262500 : unitPaise > 250000) ? 0.18 : 0.05;
  if (inclusive) {
    const gross = unitPaise * qty;
    return { gross, tax: Math.round(gross - gross / (1 + rate)) };
  }
  const net = unitPaise * qty;
  const tax = Math.round(net * rate);
  return { gross: net + tax, tax };
}

const norm = (s) => String(s || '').toUpperCase().replace(/\s+/g, ' ').trim();

/** Find product + size from a billing code: saved mapping, "SKU-SIZE", or "Name - SIZE" / "Name (SIZE)". */
export async function matcher(db) {
  const products = await all(db, 'SELECT id, sku, name FROM products');
  const maps = new Map((await all(db, 'SELECT code, product_id, size FROM sku_map')).map((m) => [m.code, m]));
  const byKey = new Map();
  for (const p of products) { byKey.set(norm(p.sku), p.id); byKey.set(norm(p.name), p.id); }
  return (code, size) => {
    const c = norm(code);
    if (maps.has(c)) return { productId: maps.get(c).product_id, size: maps.get(c).size };
    const s = norm(size);
    if (SIZES.includes(s) && byKey.has(c)) return { productId: byKey.get(c), size: s };
    const m = /^(.*?)(?:\s*[-/|]\s*|\s+|\s*\()(XXXL|XXL|XL|S|M|L)\)?$/.exec(c);
    if (m && byKey.has(m[1].trim())) return { productId: byKey.get(m[1].trim()), size: m[2] };
    return null;
  };
}

async function reverseStatements(db, sale, user, reason) {
  const items = await all(db, 'SELECT * FROM sale_items WHERE sale_id = ?', sale.id);
  const out = [];
  for (const i of items) {
    const back = sale.kind === 'sale' ? i.stock_applied : -i.stock_applied;
    if (back) {
      out.push(stmt(db, 'UPDATE stock SET qty = MAX(qty + ?, 0) WHERE product_id = ? AND size = ?', back, i.product_id, i.size));
      out.push(stmt(db, 'INSERT INTO movements (product_id, size, change, reason, user) VALUES (?, ?, ?, ?, ?)', i.product_id, i.size, back, reason, user));
    }
  }
  out.push(stmt(db, 'DELETE FROM sale_items WHERE sale_id = ?', sale.id));
  out.push(stmt(db, 'DELETE FROM sales WHERE id = ?', sale.id));
  return out;
}

/**
 * record: { source, ref, kind, day, payment, user, strict, inclusive, lines:[{code,size,productId,qty,price,discount}] }
 * Re-sending the same source+ref is safe. A changed re-send replaces the earlier entry.
 * strict=true (counter): refuses to sell more than is in stock.
 * strict=false (billing software): the sale already happened, so record it and report the shortfall.
 */
export async function recordSale(db, record) {
  const { source, ref, kind = 'sale', user, strict = false, inclusive = true, payment = '' } = record;
  const day = isDay(record.day) ? record.day : today();
  const fingerprint = await sha256(JSON.stringify([kind, day, inclusive, record.lines.map((l) => [l.productId ?? l.code, l.size, l.qty, l.price])]));
  const old = await first(db, 'SELECT * FROM sales WHERE source = ? AND ref = ?', source, ref);
  if (old && old.fingerprint === fingerprint) return { ref, status: 'duplicate' };
  const cfg = await settings(db);
  const find = await matcher(db);
  const before = old ? await reverseStatements(db, old, user, `${source} ${ref} changed`) : [];

  // Current stock, adjusted for the entry we are about to replace.
  const stock = new Map((await all(db, 'SELECT product_id, size, qty FROM stock')).map((r) => [`${r.product_id}:${r.size}`, r.qty]));
  if (old) {
    for (const i of await all(db, 'SELECT * FROM sale_items WHERE sale_id = ?', old.id)) {
      const k = `${i.product_id}:${i.size}`;
      stock.set(k, (stock.get(k) || 0) + (old.kind === 'sale' ? i.stock_applied : -i.stock_applied));
    }
  }

  const items = [], unmatched = [], short = [];
  for (const [n, line] of record.lines.entries()) {
    const hit = line.productId ? { productId: line.productId, size: line.size } : find(line.code, line.size);
    if (!hit) { unmatched.push({ n, line }); continue; }
    const product = await first(db, 'SELECT id, name, cost FROM products WHERE id = ?', hit.productId);
    if (!product) { unmatched.push({ n, line }); continue; }
    const key = `${hit.productId}:${hit.size}`;
    const have = stock.get(key) || 0;
    let applied = line.qty;
    if (kind === 'sale' && line.qty > have) {
      if (strict) fail(409, `Only ${have} of ${product.name} (${hit.size}) in stock.`);
      applied = have;
      short.push({ product: product.name, size: hit.size, sold: line.qty, had: have });
    }
    stock.set(key, have + (kind === 'sale' ? -applied : applied));
    items.push({ ...hit, qty: line.qty, applied, discount: line.discount || 0, cost: product.cost * line.qty,
      ...taxFor(line.price, line.qty, inclusive, cfg.gst_registered === '1') });
  }

  const batch = [...before];
  batch.push(stmt(db, 'DELETE FROM unmatched WHERE source = ? AND ref = ?', source, ref));
  batch.push(stmt(db, 'INSERT INTO sales (source, ref, kind, day, payment, user, fingerprint) VALUES (?, ?, ?, ?, ?, ?, ?)',
    source, ref, kind, day, payment, user, fingerprint));
  for (const i of items) {
    batch.push(stmt(db, `INSERT INTO sale_items (sale_id, product_id, size, qty, stock_applied, gross, tax, discount, cost)
      VALUES ((SELECT id FROM sales WHERE source = ? AND ref = ?), ?, ?, ?, ?, ?, ?, ?, ?)`,
      source, ref, i.productId, i.size, i.qty, i.applied, i.gross, i.tax, i.discount, i.cost));
    const change = kind === 'sale' ? -i.applied : i.applied;
    if (change) {
      batch.push(stmt(db, 'INSERT INTO stock (product_id, size, qty) VALUES (?, ?, 0) ON CONFLICT(product_id, size) DO NOTHING', i.productId, i.size));
      // In strict mode a simultaneous sale makes qty negative, the CHECK fails and the whole batch rolls back.
      batch.push(stmt(db, `UPDATE stock SET qty = ${strict ? 'qty + ?' : 'MAX(qty + ?, 0)'} WHERE product_id = ? AND size = ?`, change, i.productId, i.size));
      batch.push(stmt(db, 'INSERT INTO movements (product_id, size, change, reason, user) VALUES (?, ?, ?, ?, ?)',
        i.productId, i.size, change, `${kind === 'sale' ? 'Sold' : 'Returned'} · ${source} ${ref}`, user));
    }
  }
  for (const u of unmatched) {
    batch.push(stmt(db, 'INSERT INTO unmatched (source, ref, line, code, qty, price, day, kind, inclusive) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      source, ref, u.n, `${u.line.code || ''}${u.line.size ? ' ' + u.line.size : ''}`.trim(), u.line.qty, u.line.price, day, kind, inclusive ? 1 : 0));
  }
  await db.batch(batch);
  return { ref, status: old ? 'updated' : 'recorded', matched: items.length, unmatched: unmatched.map((u) => u.line.code), short };
}

export async function cancelSale(db, source, ref, user) {
  const old = await first(db, 'SELECT * FROM sales WHERE source = ? AND ref = ?', source, ref);
  await run(db, 'DELETE FROM unmatched WHERE source = ? AND ref = ?', source, ref);
  if (!old) return { ref, status: 'not-found' };
  await db.batch(await reverseStatements(db, old, user, `Cancelled · ${source} ${ref}`));
  return { ref, status: 'cancelled' };
}

/** Admin links an unknown billing code to a product and size; waiting lines are then applied. */
export async function resolveCode(db, code, productId, size, user) {
  await run(db, 'INSERT INTO sku_map (code, product_id, size) VALUES (?, ?, ?) ON CONFLICT(code) DO UPDATE SET product_id = excluded.product_id, size = excluded.size',
    norm(code), productId, size);
  const rows = (await all(db, 'SELECT * FROM unmatched')).filter((r) => norm(r.code) === norm(code));
  const cfg = await settings(db);
  for (const r of rows) {
    const product = await first(db, 'SELECT cost FROM products WHERE id = ?', productId);
    const sale = await first(db, 'SELECT id FROM sales WHERE source = ? AND ref = ?', r.source, r.ref);
    const have = (await first(db, 'SELECT qty FROM stock WHERE product_id = ? AND size = ?', productId, size))?.qty || 0;
    const applied = r.kind === 'sale' ? Math.min(have, r.qty) : r.qty;
    const change = r.kind === 'sale' ? -applied : applied;
    const t = taxFor(r.price, r.qty, !!r.inclusive, cfg.gst_registered === '1');
    await db.batch([
      stmt(db, 'INSERT INTO sale_items (sale_id, product_id, size, qty, stock_applied, gross, tax, cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        sale.id, productId, size, r.qty, applied, t.gross, t.tax, product.cost * r.qty),
      stmt(db, 'INSERT INTO stock (product_id, size, qty) VALUES (?, ?, 0) ON CONFLICT(product_id, size) DO NOTHING', productId, size),
      stmt(db, 'UPDATE stock SET qty = MAX(qty + ?, 0) WHERE product_id = ? AND size = ?', change, productId, size),
      stmt(db, 'INSERT INTO movements (product_id, size, change, reason, user) VALUES (?, ?, ?, ?, ?)', productId, size, change, `Matched · ${r.source} ${r.ref}`, user),
      stmt(db, 'DELETE FROM unmatched WHERE id = ?', r.id),
    ]);
  }
  return rows.length;
}
