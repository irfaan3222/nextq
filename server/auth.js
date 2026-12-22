import { fail, first, run, json, text } from './util.js';

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const randomHex = (bytes) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

export async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  // 100,000 is the most Cloudflare Workers allows for PBKDF2.
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, key, 256));
}

export function checkPassword(p) {
  if (typeof p !== 'string' || p.length < 8 || p.length > 100) fail(400, 'Password must be at least 8 characters.');
  return p;
}

const cookie = (request, value, maxAge) =>
  `ut_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;

export async function currentUser(db, request) {
  const token = /(?:^|;\s*)ut_session=([a-f0-9]{64})/.exec(request.headers.get('Cookie') || '')?.[1];
  if (!token) return null;
  return first(db, `SELECT u.id, u.username, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`, await sha256(token), Date.now());
}

export async function login(db, request, body) {
  const username = text(body.username, 40, 'Username', true).toLowerCase();
  const since = Date.now() - 15 * 60e3;
  const tries = await first(db, 'SELECT COUNT(*) n FROM login_attempts WHERE username = ? AND at > ?', username, since);
  if (tries.n >= 8) fail(429, 'Too many wrong attempts. Try again in 15 minutes.');
  const user = await first(db, 'SELECT * FROM users WHERE username = ? AND active = 1', username);
  const hash = await hashPassword(String(body.password || ''), user?.salt || 'none');
  if (!user || hash !== user.pass_hash) {
    await run(db, 'INSERT INTO login_attempts (username, at) VALUES (?, ?)', username, Date.now());
    fail(401, 'Wrong username or password.');
  }
  const token = randomHex(32);
  await db.batch([
    db.prepare('DELETE FROM login_attempts WHERE username = ? OR at < ?').bind(username, since),
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), user.id, Date.now() + 12 * 3600e3),
  ]);
  return json({ user: { username: user.username, name: user.name, role: user.role } }, 200, { 'Set-Cookie': cookie(request, token, 12 * 3600) });
}

export async function logout(db, request) {
  const token = /ut_session=([a-f0-9]{64})/.exec(request.headers.get('Cookie') || '')?.[1];
  if (token) await run(db, 'DELETE FROM sessions WHERE token_hash = ?', await sha256(token));
  return json({ ok: true }, 200, { 'Set-Cookie': cookie(request, '', 0) });
}
