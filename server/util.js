export const SIZES = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };
export const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

/** Shop date (India) as YYYY-MM-DD. */
export const today = (offsetDays = 0) =>
  new Date(Date.now() + 5.5 * 3600e3 + offsetDays * 86400e3).toISOString().slice(0, 10);

export const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d));
export const paise = (rupees, label = 'Amount') => {
  const n = Number(rupees);
  if (rupees === '' || rupees === null || !Number.isFinite(n) || n < 0 || n > 1e8) fail(400, `${label} must be a number of 0 or more.`);
  return Math.round(n * 100);
};
export const whole = (value, label = 'Quantity', min = 0) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > 100000) fail(400, `${label} must be a whole number of ${min} or more.`);
  return n;
};
export const text = (value, max, label, required = false) => {
  const s = String(value ?? '').trim();
  if (required && !s) fail(400, `${label} is required.`);
  return s.slice(0, max);
};
export const sizeOf = (s) => {
  const v = String(s || '').toUpperCase();
  if (!SIZES.includes(v)) fail(400, 'Unknown size.');
  return v;
};

export const all = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
export const first = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
export const run = (db, sql, ...args) => db.prepare(sql).bind(...args).run();
export const stmt = (db, sql, ...args) => db.prepare(sql).bind(...args);

export async function settings(db) {
  const rows = await all(db, 'SELECT key, value FROM settings');
  const s = { gst_registered: '1', low_stock: '3', max_discount: '20', dead_days: '60', zoho_secret: '', api_key_hash: '' };
  for (const r of rows) s[r.key] = r.value;
  return s;
}
export const setSetting = (db, key, value) =>
  run(db, 'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, String(value));
