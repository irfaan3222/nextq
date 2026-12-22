// End-to-end checks against a running local server: npm run dev, then npm test
// Needs a freshly set-up local database and ADMIN_PASSWORD / STAFF_PASSWORD.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

const BASE = process.env.BASE || 'http://localhost:8788';
let passed = 0;
async function call(path, { method = 'GET', body, cookie, headers = {} } = {}) {
  const res = await fetch(BASE + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, data: type.includes('json') ? await res.json() : await res.text(), cookie: res.headers.get('set-cookie')?.split(';')[0] };
}
const check = async (name, fn) => { await fn(); passed++; console.log('  ok', name); };
const signIn = async (username, password) => {
  const r = await call('/api/auth/login', { method: 'POST', body: { username, password } });
  assert.equal(r.status, 200, `login ${username}`);
  return r.cookie;
};

const admin = await signIn('admin', process.env.ADMIN_PASSWORD);
const staff = await signIn('staff', process.env.STAFF_PASSWORD);
const report = async () => (await call('/api/admin/report', { cookie: admin })).data;
const product = async (id) => (await call('/api/products', { cookie: admin })).data.products.find((p) => p.id === id);

await check('public catalogue has 32 products and no cost or SKU', async () => {
  const { data } = await call('/api/catalog');
  assert.equal(data.products.length, 32);
  assert.ok(data.products.every((p) => p.cost === undefined && p.sku === undefined));
});
await check('signed-out and employee requests are refused where they should be', async () => {
  assert.equal((await call('/api/products')).status, 401);
  for (const path of ['report', 'expenses', 'purchases', 'users', 'settings', 'unmatched']) {
    assert.equal((await call(`/api/admin/${path}`, { cookie: staff })).status, 403, path);
  }
  assert.ok((await call('/api/products', { cookie: staff })).data.products.every((p) => p.cost === undefined));
  assert.equal((await call('/api/products/1', { method: 'PATCH', cookie: staff, body: { cost: 1 } })).status, 403);
  assert.equal((await call('/api/products/1', { method: 'DELETE', cookie: staff })).status, 403);
});
await check('employee can edit product and stock', async () => {
  assert.equal((await call('/api/products/2', { method: 'PATCH', cookie: staff, body: { price: 2149, stock: { M: 9 } } })).status, 200);
  const p = await product(2);
  assert.equal(p.price, 2149); assert.equal(p.stock.M, 9);
});
await check('cross-site writes are blocked', async () => {
  assert.equal((await call('/api/products/2', { method: 'PATCH', cookie: admin, body: { price: 1 }, headers: { Origin: 'https://evil.example' } })).status, 403);
});
await check('customer like reaches the admin dashboard, once per phone', async () => {
  const before = (await report()).products.find((p) => p.id === 10).likes;
  const body = { productId: 10, liked: true, visitor: 'abcdef0123456789abcdef', size: 'L' };
  await call('/api/likes', { method: 'POST', body }); await call('/api/likes', { method: 'POST', body });
  assert.equal((await report()).products.find((p) => p.id === 10).likes, before + 1);
  await call('/api/likes', { method: 'POST', body: { ...body, liked: false } });
  assert.equal((await report()).products.find((p) => p.id === 10).likes, before);
});
await check('counter sale reduces stock; overselling and large staff discount are refused', async () => {
  const had = (await product(3)).stock.L;
  const sale = await call('/api/sales', { method: 'POST', cookie: staff, body: { items: [{ productId: 3, size: 'L', qty: 1 }] } });
  assert.equal(sale.status, 201);
  assert.equal((await product(3)).stock.L, had - 1);
  assert.equal((await call('/api/sales', { method: 'POST', cookie: staff, body: { items: [{ productId: 3, size: 'L', qty: 999 }] } })).status, 409);
  assert.equal((await call('/api/sales', { method: 'POST', cookie: staff, body: { items: [{ productId: 3, size: 'L', qty: 1, price: 10 }] } })).status, 403);
  assert.equal((await product(3)).stock.L, had - 1);
});
await check('purchase adds stock and averages cost; expense changes net profit', async () => {
  const p = await product(4), units = Object.values(p.stock).reduce((a, b) => a + b, 0);
  const r = await call('/api/admin/purchases', { method: 'POST', cookie: admin, body: { supplier: 'Test', items: [{ productId: 4, size: 'M', qty: 10, unitCost: 900 }] } });
  assert.equal(r.status, 201);
  const after = await product(4);
  assert.equal(after.stock.M, p.stock.M + 10);
  const expected = p.cost ? (units * p.cost + 9000) / (units + 10) : 900;
  assert.ok(Math.abs(after.cost - expected) < 0.01);
  const net = (await report()).totals.net;
  await call('/api/admin/expenses', { method: 'POST', cookie: admin, body: { category: 'Rent', amount: 500 } });
  assert.equal((await report()).totals.net, net - 50000);
});

const key = (await call('/api/admin/api-key', { method: 'POST', cookie: admin, body: {} })).data.key;
const H = { 'X-API-Key': key };
const bill = (invoice_no, items, extra = {}) => call('/api/integrations/sales', { method: 'POST', headers: H, body: { source: 'mybill', invoice_no, items, ...extra } });

await check('billing API: wrong key refused; same invoice counted once; edit and cancel work', async () => {
  assert.equal((await call('/api/integrations/sales', { method: 'POST', headers: { 'X-API-Key': 'nope' }, body: {} })).status, 401);
  const had = (await product(1)).stock.M;
  assert.equal((await bill('A1', [{ sku: 'UT-SH01-M', qty: 2, price: 1899 }])).data.status, 'recorded');
  assert.equal((await bill('A1', [{ sku: 'UT-SH01-M', qty: 2, price: 1899 }])).data.status, 'duplicate');
  assert.equal((await product(1)).stock.M, had - 2);
  assert.equal((await bill('A1', [{ sku: 'Stripe Oxford Shirt - M', qty: 1, price: 1899 }])).data.status, 'updated');
  assert.equal((await product(1)).stock.M, had - 1);
  assert.equal((await bill('A1', [], { status: 'cancelled' })).data.status, 'cancelled');
  assert.equal((await product(1)).stock.M, had);
});
await check('unknown code waits, then applies once matched', async () => {
  const had = (await product(6)).stock.M;
  assert.deepEqual((await bill('A2', [{ sku: 'OLD-CODE-9', qty: 1, price: 2000 }])).data.unmatched, ['OLD-CODE-9']);
  assert.equal((await call('/api/admin/unmatched', { cookie: admin })).data.length, 1);
  assert.equal((await call('/api/admin/unmatched', { method: 'POST', cookie: admin, body: { code: 'OLD-CODE-9', productId: 6, size: 'M' } })).data.applied, 1);
  assert.equal((await product(6)).stock.M, had - 1);
});
await check('billing sale above stock is recorded, floored at zero and flagged', async () => {
  const had = (await product(7)).stock.S;
  const r = await bill('A3', [{ sku: 'UT-SH07-S', qty: had + 3, price: 1799 }]);
  assert.equal(r.data.short[0].had, had);
  assert.equal((await product(7)).stock.S, 0);
});
await check('Zoho webhook with signature', async () => {
  await call('/api/admin/settings', { method: 'PATCH', cookie: admin, body: { zoho_secret: 'secretsecret123' } });
  const raw = JSON.stringify({ invoice: { invoice_number: 'INV-7', status: 'sent', date: '2026-12-22', is_inclusive_tax: true, line_items: [{ sku: 'UT-PT01-M', quantity: 1, rate: 2299 }] } });
  const had = (await product(17)).stock.M;
  assert.equal((await call('/api/integrations/zoho', { method: 'POST', headers: { ...H, 'X-Zoho-Webhook-Signature': 'bad' }, body: raw })).status, 401);
  const sig = createHmac('sha256', 'secretsecret123').update(raw).digest('base64');
  assert.equal((await call('/api/integrations/zoho', { method: 'POST', headers: { ...H, 'X-Zoho-Webhook-Signature': sig }, body: raw })).data.status, 'recorded');
  assert.equal((await product(17)).stock.M, had - 1);
});
await check('disabled employee is signed out at once', async () => {
  const users = (await call('/api/admin/users', { cookie: admin })).data;
  const id = users.find((u) => u.username === 'staff').id;
  await call(`/api/admin/users/${id}`, { method: 'PATCH', cookie: admin, body: { active: false } });
  assert.equal((await call('/api/products', { cookie: staff })).status, 401);
  await call(`/api/admin/users/${id}`, { method: 'PATCH', cookie: admin, body: { active: true } });
});
console.log(`\n${passed} checks passed.`);
