// Creates the tables, loads the catalogue and creates the two logins.
//   node scripts/setup.mjs --local [--sample]     (your computer)
//   node scripts/setup.mjs --remote               (live Cloudflare database)
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomBytes, pbkdf2Sync } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const where = process.argv.includes('--remote') ? '--remote' : '--local';
const sample = process.argv.includes('--sample');
if (sample && where === '--remote') { console.error('Sample data is for local demos only.'); process.exit(1); }

const window = {};
new Function('window', readFileSync('public/catalog-data.js', 'utf8'))(window);
const q = (v) => `'${String(v).replaceAll("'", "''")}'`;
const day = (back = 0) => new Date(Date.now() + 5.5 * 3600e3 - back * 86400e3).toISOString().slice(0, 10);

const sql = [readFileSync('d1/schema.sql', 'utf8')];
for (const p of window.UT_SEED_PRODUCTS) {
  sql.push(`INSERT OR IGNORE INTO products (id, sku, name, category, price, color, image, popular, created_day) VALUES (${p.id}, ${q(p.sku)}, ${q(p.name)}, ${q(p.category)}, ${p.price * 100}, ${q(p.color)}, ${q(p.image)}, ${p.popular}, ${q(day())});`);
  for (const [size, qty] of Object.entries(p.stock)) sql.push(`INSERT OR IGNORE INTO stock (product_id, size, qty) VALUES (${p.id}, ${q(size)}, ${qty});`);
}

const logins = [];
for (const [username, name, role] of [['admin', 'Shop Owner', 'admin'], ['staff', 'Shop Staff', 'employee']]) {
  const password = process.env[`${username.toUpperCase()}_PASSWORD`] || randomBytes(9).toString('base64url');
  const salt = randomBytes(16).toString('hex');
  const hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  // Existing accounts keep their password.
  sql.push(`INSERT OR IGNORE INTO users (username, name, role, pass_hash, salt) VALUES (${q(username)}, ${q(name)}, ${q(role)}, ${q(hash)}, ${q(salt)});`);
  logins.push({ username, role, password });
}

if (sample) {
  // Made-up activity so the dashboard has something to show. Never loaded on the live database.
  sql.push('UPDATE products SET cost = CAST(price * 0.58 AS INTEGER) WHERE cost = 0;');
  let n = 0;
  for (let back = 20; back >= 0; back--) {
    for (let k = 0; k < 2 + (back % 3); k++) {
      const p = window.UT_SEED_PRODUCTS[(back * 7 + k * 5) % 24];
      const size = ['M', 'L', 'XL', 'S'][(back + k) % 4];
      const ref = `SAMPLE-${++n}`;
      const gross = p.price * 100;
      sql.push(`INSERT OR IGNORE INTO sales (source, ref, kind, day, payment, user) VALUES ('counter', '${ref}', 'sale', '${day(back)}', '${['Cash', 'UPI', 'Card'][n % 3]}', 'staff');`);
      sql.push(`INSERT INTO sale_items (sale_id, product_id, size, qty, stock_applied, gross, tax, cost) SELECT id, ${p.id}, '${size}', 1, 1, ${gross}, ${Math.round(gross - gross / (p.price > 2625 ? 1.18 : 1.05))}, ${Math.round(gross * 0.58)} FROM sales WHERE ref = '${ref}' AND NOT EXISTS (SELECT 1 FROM sale_items WHERE sale_id = sales.id);`);
    }
  }
  [['Rent', 6000], ['Salary', 9000], ['Electricity', 1400], ['Marketing', 1500]].forEach(([c, a], i) =>
    sql.push(`INSERT INTO expenses (day, category, amount, note, user) SELECT '${day(Math.min(i, Number(day().slice(8)) - 1))}', '${c}', ${a * 100}, 'Sample', 'admin' WHERE NOT EXISTS (SELECT 1 FROM expenses WHERE note = 'Sample' AND category = '${c}');`));
  [[5, 9], [1, 7], [23, 6], [8, 5], [31, 4], [14, 3]].forEach(([id, count]) => {
    for (let i = 0; i < count; i++) sql.push(`INSERT OR IGNORE INTO likes (product_id, visitor, size, day) VALUES (${id}, 'sample-0000-0000-${id}-${i}', '${['L', 'M', 'XL'][i % 3]}', '${day(i % 6)}');`);
  });
  sql.push('UPDATE stock SET qty = 0 WHERE product_id = 5 AND size = \'L\';');
}

const dir = mkdtempSync(join(tmpdir(), 'ut-'));
const file = join(dir, 'setup.sql');
writeFileSync(file, sql.join('\n'));
try {
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'urban-threads-db', where, '--yes', process.platform === 'win32' ? `--file="${file}"` : `--file=${file}`], { stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32' });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log('\nDatabase ready. Save these logins now; they are not stored anywhere in readable form.');
console.log('(If the accounts already existed, their old passwords still apply.)\n');
for (const l of logins) console.log(`  ${l.role.padEnd(9)} username: ${l.username.padEnd(6)} password: ${l.password}`);
