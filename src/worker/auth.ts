import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { randomBytes, randomInt, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { EMAIL, PASSWORD, USERNAME, type Me } from '../shared.ts';

const CODE_MS = 15 * 60_000;
const CODE_TRIES = 5;
const FROM = { email: 'verify@worldmates.xyz', name: 'worldmates' };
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
  return { username: text('username'), email: text('email').toLowerCase(), code: text('code'), guestId: text('guestId'), password };
}

const mail = (c: Context<App>, to: string, subject: string, text: string) =>
  c.env.EMAIL.send({ from: FROM, to, subject, text, html: `<p style="font:16px sans-serif">${text}</p>` });

// Step 1: nothing is created until the mailbox proves it can receive the code.
auth.post('/signup', async c => {
  const { username, email, password } = await fields(c);
  if (!USERNAME.test(username) || !EMAIL.test(email) || !PASSWORD.test(password)) {
    return c.json({ error: 'Username: 3-16 letters, numbers or _. A real email. Password: 8 characters or more.' }, 400);
  }
  // also limit per mailbox, so nobody can be flooded from many addresses
  if (!(await c.env.AUTH_LIMIT.limit({ key: email })).success) return c.json({ error: 'Too many tries. Wait a minute.' }, 429);
  const taken = await c.env.DB.prepare('SELECT username = ?1 AS name FROM users WHERE username = ?1 OR email = ?2 ORDER BY name DESC')
    .bind(username, email).first<{ name: number }>();
  if (taken?.name) return c.json({ error: 'That username is taken' }, 409);

  const code = String(randomInt(1_000_000)).padStart(6, '0');
  try {
    // an address that already has an account gets the same reply, so sign-up does not reveal who is registered
    if (taken) await mail(c, email, 'You already have a worldmates account', 'Someone tried to sign up with this address. Log in with your existing account instead.');
    else {
      const salt = randomBytes(16);
      const hash = await derive(password, salt);
      await c.env.DB.prepare('INSERT OR REPLACE INTO pending (email, username, salt, hash, code, expires) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(email, username, salt.toString('hex'), hash.toString('hex'), sha(code), Date.now() + CODE_MS).run();
      await mail(c, email, `${code} is your worldmates code`, `Your worldmates code is ${code}. It works for 15 minutes.`);
    }
  } catch (error) {
    console.error('sign-up email failed', error);
    return c.json({ error: 'We could not send the email. Try again later.' }, 502);
  }
  // import.meta.env.DEV is false in the built Worker, so the code never leaves production
  return c.json({ ok: true, devCode: import.meta.env.DEV && !taken ? code : undefined });
});

// Step 2
auth.post('/verify', async c => {
  const { email, code, guestId } = await fields(c);
  // counting the try in the same statement stops parallel guessing
  const pending = await c.env.DB.prepare('UPDATE pending SET attempts = attempts + 1 WHERE email = ? AND expires > ? AND attempts < ? RETURNING *')
    .bind(email, Date.now(), CODE_TRIES).first<{ username: string; salt: string; hash: string; code: string }>();
  if (!pending || !timingSafeEqual(Buffer.from(sha(code)), Buffer.from(pending.code))) {
    return c.json({ error: 'Wrong or expired code. Sign up again for a new one.' }, 400);
  }
  const playerId = crypto.randomUUID(); // never sent to the browser
  const made = await c.env.DB.prepare('INSERT OR IGNORE INTO users (username, player_id, salt, hash, email) VALUES (?, ?, ?, ?, ?)')
    .bind(pending.username, playerId, pending.salt, pending.hash, email).run();
  if (!made.meta.changes) return c.json({ error: 'That username was just taken. Sign up with another.' }, 409);
  await c.env.DB.prepare('DELETE FROM pending WHERE email = ?').bind(email).run();
  // keep the XP earned as a guest; only the browser that earned it knows that id
  await c.env.DB.prepare('UPDATE players SET id = ?, name = ?, guest = 0 WHERE id = ? AND guest = 1')
    .bind(playerId, pending.username, guestId).run();
  await startSession(c, pending.username);
  return c.json({ ok: true, username: pending.username });
});

auth.post('/signin', async c => {
  const { username, password } = await fields(c); // username may also be the email
  const user = await c.env.DB.prepare('SELECT username, salt, hash FROM users WHERE username = ?1 OR email = lower(?1)')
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
