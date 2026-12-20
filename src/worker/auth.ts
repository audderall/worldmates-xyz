import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { PASSWORD, USERNAME, type Me } from '../shared.ts';

const SESSION_S = 60 * 60 * 24 * 30;
const COOKIE = 'session';

// OWASP's scrypt setting for 16 MB of memory
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 32, { N: 2 ** 14, r: 8, p: 5 }, (error, key) => (error ? reject(error) : resolve(key))));
// only the hash of a session token is stored, so a leaked database cannot be replayed
const sha = (token: string) => createHash('sha256').update(token).digest('hex');

type App = { Bindings: Env };
export interface Account { username: string; playerId: string }

export async function account(c: Context<App>): Promise<Account | null> {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  return c.env.DB.prepare(
    'SELECT u.username, u.player_id AS playerId FROM sessions s JOIN users u ON u.username = s.username WHERE s.token = ? AND s.expires > ?',
  ).bind(sha(token), Date.now()).first<Account>();
}

async function startSession(c: Context<App>, username: string) {
  const token = randomBytes(32).toString('hex');
  await c.env.DB.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(sha(token), username, Date.now() + SESSION_S * 1000).run();
  setCookie(c, COOKIE, token, { httpOnly: true, secure: new URL(c.req.url).protocol === 'https:', sameSite: 'Lax', path: '/', maxAge: SESSION_S });
}

export const auth = new Hono<App>();

auth.use(async (c, next) => {
  if (c.req.method !== 'POST') return next();
  const origin = c.req.header('Origin');
  if (origin && new URL(origin).host !== new URL(c.req.url).host) return c.json({ error: 'Bad origin' }, 403);
  const ip = c.req.header('CF-Connecting-IP') ?? 'local';
  if (!(await c.env.AUTH_LIMIT.limit({ key: ip })).success) return c.json({ error: 'Too many tries. Wait a minute.' }, 429);
  await next();
});

async function fields(c: Context<App>) {
  const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const text = (key: string) => (typeof body?.[key] === 'string' ? (body[key] as string).trim() : '');
  const password = typeof body?.password === 'string' ? body.password : ''; // spaces count
  return { username: text('username'), guestId: text('guestId'), password };
}

// ponytail: no email check or password reset. Restore the mailed code (in git history) on Workers Paid.
auth.post('/signup', async c => {
  const { username, password, guestId } = await fields(c);
  if (!USERNAME.test(username) || !PASSWORD.test(password)) {
    return c.json({ error: 'Username: 3-16 letters, numbers or _. Password: 8 characters or more.' }, 400);
  }
  const salt = randomBytes(16);
  const hash = await derive(password, salt);
  const playerId = crypto.randomUUID(); // never sent to the browser
  // one statement, so two people cannot take the same name
  const made = await c.env.DB.prepare('INSERT OR IGNORE INTO users (username, player_id, salt, hash) VALUES (?, ?, ?, ?)')
    .bind(username, playerId, salt.toString('hex'), hash.toString('hex')).run();
  if (!made.meta.changes) return c.json({ error: 'That username is taken' }, 409);
  // keep the XP earned as a guest; only the browser that earned it knows that id
  await c.env.DB.prepare('UPDATE players SET id = ?, name = ?, guest = 0 WHERE id = ? AND guest = 1')
    .bind(playerId, username, guestId).run();
  await startSession(c, username);
  return c.json({ ok: true, username });
});

auth.post('/signin', async c => {
  const { username, password } = await fields(c);
  const user = await c.env.DB.prepare('SELECT username, salt, hash FROM users WHERE username = ?')
    .bind(username).first<{ username: string; salt: string; hash: string }>();
  // hash even for an unknown user, so response time does not reveal who exists
  const key = await derive(password.slice(0, 128), Buffer.from(user?.salt ?? '00'.repeat(16), 'hex'));
  if (!user || !timingSafeEqual(key, Buffer.from(user.hash, 'hex'))) return c.json({ error: 'Wrong username or password' }, 401);
  await startSession(c, user.username);
  return c.json({ ok: true });
});

auth.post('/signout', async c => {
  const token = getCookie(c, COOKIE);
  if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(sha(token)).run();
  deleteCookie(c, COOKIE, { path: '/' });
  return c.json({ ok: true });
});

auth.get('/me', async c => {
  const user = await account(c);
  if (!user) return c.json(null);
  const row = await c.env.DB.prepare('SELECT xp FROM players WHERE id = ?').bind(user.playerId).first<{ xp: number }>();
  return c.json<Me>({ username: user.username, tag: user.playerId.slice(0, 6), xp: row?.xp ?? 0 });
});
