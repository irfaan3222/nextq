import { fail, json, paise, whole, text, settings, today, isDay } from './util.js';
import { sha256 } from './auth.js';
import { recordSale, cancelSale } from './sales.js';

export function toLines(items) {
  if (!Array.isArray(items) || !items.length || items.length > 100) fail(400, 'Send 1 to 100 line items.');
  return items.map((i) => ({
    code: text(i.sku || i.code || i.name, 120, 'Item code', true),
    size: text(i.size, 8, 'Size'),
    qty: whole(i.qty ?? i.quantity, 'Quantity', 1),
    price: paise(i.price ?? i.rate, 'Price'),
  }));
}

/** Generic format: { source, invoice_no, date, status, type, price_includes_tax, items:[{sku,qty,price,size?}] } */
export async function ingest(db, body) {
  const source = text(body.source || 'api', 20, 'Source').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'api';
  if (source === 'counter') fail(400, '"counter" is reserved for the shop counter.');
  const ref = text(body.invoice_no, 80, 'invoice_no', true);
  const kind = body.type === 'return' ? 'return' : 'sale';
  const key = kind === 'return' ? `R:${ref}` : ref;
  if (body.status === 'cancelled') return cancelSale(db, source, key, source);
  return recordSale(db, {
    source, ref: key, kind, user: source, day: isDay(body.date) ? body.date : today(),
    inclusive: body.price_includes_tax !== false, lines: toLines(body.items),
  });
}

async function requireKey(db, request, url) {
  const given = request.headers.get('X-API-Key') || url.searchParams.get('key') || '';
  const cfg = await settings(db);
  if (!cfg.api_key_hash || !given || (await sha256(given)) !== cfg.api_key_hash) fail(401, 'Invalid or missing API key.');
  return cfg;
}

/** Zoho signs: sorted query params as key+value, then the raw JSON body; HMAC-SHA256, base64. */
export async function zohoSignature(secret, url, raw) {
  const query = [...url.searchParams.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => k + v).join('');
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(query + raw));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

export async function handleIntegration(db, request, url, path) {
  const cfg = await requireKey(db, request, url);
  const raw = await request.text();
  if (raw.length > 200000) fail(413, 'Payload too large.');
  let body;
  try { body = JSON.parse(raw); } catch { fail(400, 'Body must be JSON.'); }

  if (path === 'sales') return json(await ingest(db, body));

  if (path === 'zoho') {
    if (cfg.zoho_secret && request.headers.get('X-Zoho-Webhook-Signature') !== (await zohoSignature(cfg.zoho_secret, url, raw))) {
      fail(401, 'Zoho signature does not match.');
    }
    const doc = body.invoice || body.salesreceipt || body.creditnote;
    if (!doc) fail(400, 'Expected an invoice, salesreceipt or creditnote.');
    const status = String(doc.status || '').toLowerCase();
    if (status === 'draft') return json({ status: 'ignored-draft' });
    return json(await ingest(db, {
      source: 'zoho',
      invoice_no: doc.invoice_number || doc.receipt_number || doc.salesreceipt_number || doc.creditnote_number,
      date: doc.date,
      type: body.creditnote ? 'return' : 'sale',
      status: status === 'void' ? 'cancelled' : status,
      price_includes_tax: doc.is_inclusive_tax === true,
      items: (doc.line_items || []).map((l) => ({ sku: l.sku || l.name, qty: l.quantity, price: l.rate })),
    }));
  }
  return fail(404, 'Unknown integration.');
}
