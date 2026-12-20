import { exports } from 'cloudflare:workers';
import { Hono, type Context } from 'hono';
import { GUEST_NAME, MODES, type Clash, type Mode, type Stats, LIFETIME_PADDING } from '../shared.ts';
import { clash } from './game.ts';
import { account, auth } from './auth.ts';
import type { Result } from './match.ts';
import { withSample } from './sample.ts';

export { Match } from './match.ts';
export { Matchmaker } from './matchmaker.ts';

// One matchmaker per mode: splitting a queue would strand players when traffic is low.
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const app = new Hono<{ Bindings: Env }>();

app.route('/api/auth', auth);

// Signed in: identity comes from the session cookie. Guest: the browser holds a
// secret id and picks a name. Either way the Durable Objects get a checked URL.
async function identify(c: Context<{ Bindings: Env }>): Promise<Request | Response> {
  if (c.req.header('Upgrade') !== 'websocket') return c.text('Expected a WebSocket', 426);
  const url = new URL(c.req.url);
  const user = await account(c);
  const id = user?.playerId ?? url.searchParams.get('id') ?? '';
  if (!UUID.test(id)) return c.text('Bad player id', 400);
  const given = url.searchParams.get('name')?.trim() ?? '';
  url.searchParams.set('id', id);
  url.searchParams.set('name', user?.username ?? (GUEST_NAME.test(given) ? given : `Player-${id.slice(0, 4)}`));
  url.searchParams.set('guest', user ? '0' : '1');
  return new Request(url, c.req.raw);
}

app.get('/api/queue/:mode', async c => {
  const mode = c.req.param('mode') as Mode;
  if (!MODES.includes(mode)) return c.text('Unknown mode', 404);
  const request = await identify(c);
  if (request instanceof Response) return request;
  const url = new URL(request.url);
  url.searchParams.set('mode', mode);
  // country comes from Cloudflare, never from the client
  url.searchParams.set('country', (c.req.raw.cf?.country as string | undefined) ?? 'XX');
  return exports.Matchmaker.getByName(mode).fetch(new Request(url, request));
});

app.get('/api/match/:match', async c => {
  const match = c.req.param('match') ?? '';
  if (!UUID.test(match)) return c.text('Bad match id', 400);
  const request = await identify(c);
  return request instanceof Response ? request : exports.Match.getByName(match).fetch(request);
});

app.get('/api/rivals/:code', async c => {
  const code = c.req.param('code');
  if (!/^[A-Z]{2}$/.test(code)) return c.json({ error: 'Bad country' }, 400);
  const { results } = await c.env.DB.prepare(
    `SELECT b AS rival, a_wins AS wins, b_wins AS losses, draws FROM clashes WHERE a = ?1
     UNION ALL SELECT a, b_wins, a_wins, draws FROM clashes WHERE b = ?1`,
  ).bind(code).all<Clash>();
  return c.json(results);
});

let cached: { at: number; data: Stats } | undefined; // per isolate, so polling does not hammer D1
app.get('/api/stats', async c => {
  if (!cached || Date.now() - cached.at > 10_000) {
    const [totals, players, countries] = await c.env.DB.batch<any>([
      c.env.DB.prepare('SELECT k, n FROM totals'),
      c.env.DB.prepare('SELECT substr(id, 1, 6) AS tag, COALESCE(name, substr(id, 1, 6)) AS name, guest, country, xp, pfp FROM players ORDER BY xp DESC LIMIT 10'),
      c.env.DB.prepare('SELECT code, xp FROM countries ORDER BY xp DESC'),
    ]);
    const n = Object.fromEntries(totals.results.map(r => [r.k, r.n]));
    cached = { at: Date.now(), data: withSample({ lifetime: n.lifetime + LIFETIME_PADDING, active: n.active, players: players.results, countries: countries.results }) };
  }
  return c.json(cached.data);
});

export default {
  fetch: app.fetch,

  // Batched writes: one D1 transaction for up to 100 matches.
  async queue(batch: MessageBatch<Result[]>, env: Env) {
    const now = Date.now();
    const countries: Record<string, number> = {};
    const statements = batch.messages.flatMap(m => m.body).map(({ id, name, guest, country, xp, pfp }) => {
      countries[country] = (countries[country] ?? 0) + xp;
      return env.DB.prepare(
        'INSERT INTO players (id, country, xp, last_seen, name, guest, pfp) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT (id) DO UPDATE SET country = ?2, xp = xp + ?3, last_seen = ?4, name = ?5, pfp = ?7',
      ).bind(id, country, xp, now, name, guest ? 1 : 0, pfp ?? 0);
    });
    for (const [code, xp] of Object.entries(countries)) {
      statements.push(env.DB.prepare('INSERT INTO countries VALUES (?1, ?2) ON CONFLICT (code) DO UPDATE SET xp = xp + ?2').bind(code, xp));
    }
    for (const { body: [x, y] } of batch.messages) {
      // a message with one player was a bot match, which is no country's win
      const result = y && clash(x, y);
      if (!result) continue;
      statements.push(env.DB.prepare(
        'INSERT INTO clashes VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (a, b) DO UPDATE SET a_wins = a_wins + ?3, b_wins = b_wins + ?4, draws = draws + ?5',
      ).bind(result.a, result.b, result.aWins, result.bWins, result.draws));
    }
    await env.DB.batch(statements);
  },

  // Counted once a minute: players who finished a match in the last 2 minutes.
  async scheduled(_event: ScheduledController, env: Env) {
    await env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(Date.now()).run();
    await env.DB.prepare('DELETE FROM pending WHERE expires < ?').bind(Date.now()).run();
    await env.DB.prepare("UPDATE totals SET n = (SELECT count(*) FROM players WHERE last_seen > ?) WHERE k = 'active'")
      .bind(Date.now() - 120_000).run();
  },
};
