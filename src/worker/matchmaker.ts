import { DurableObject, exports } from 'cloudflare:workers';
import { toPfp, type Mode } from '../shared.ts';
import { makeBot } from './bot.ts';
import { Queue } from './queue.ts';

const WAIT_MS = 2000; // how long to hold out for a rival from another country
const BOT_AFTER_MS = 10_000; // then a computer player steps in
// Creating a match is a subrequest, so one alarm only makes this many.
const MAX_PAIRS = 500;

export interface Entrant { id: string; name: string; guest: boolean; country: string; mode: Mode; pfp: number; since: number; bot?: boolean }

export class Matchmaker extends DurableObject<Env> {
  private queue = new Queue<WebSocket>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // memory is lost on hibernation; the sockets and their attachments are not
    for (const ws of ctx.getWebSockets()) if (ws.readyState === WebSocket.OPEN) this.queue.add(ws, info(ws));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const me: Entrant = {
      id: url.searchParams.get('id')!,
      name: url.searchParams.get('name')!,
      guest: url.searchParams.get('guest') === '1',
      country: url.searchParams.get('country')!,
      mode: url.searchParams.get('mode') as Mode,
      pfp: toPfp(url.searchParams.get('pfp')),
      since: Date.now(),
    };
    server.serializeAttachment(me);

    const rival = this.queue.takeRival(me);
    if (rival) await this.start([rival, server], [info(rival), me]);
    else {
      this.queue.add(server, me);
      if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + WAIT_MS);
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  // The sockets must already be out of the queue, so nobody else can claim them.
  private async start(sockets: WebSocket[], players: Entrant[]) {
    const match = crypto.randomUUID();
    try {
      await exports.Match.getByName(match).create(players[0].mode, players);
    } catch (error) {
      // never strand claimed players: drop them so their browsers can retry
      console.error('match create failed', error);
      for (const ws of sockets) ws.close(1013, 'try again');
      return;
    }
    for (const ws of sockets) {
      try {
        ws.send(JSON.stringify({ type: 'matched', match }));
        ws.close(1000, 'matched');
      } catch {} // left the queue; the match cancels itself
    }
  }

  async alarm() {
    const pairs = this.queue.takePairs(MAX_PAIRS);
    // anyone still alone after a while plays a bot
    const lonely = this.queue.takeWhere(entry => Date.now() - entry.since! >= BOT_AFTER_MS, MAX_PAIRS - pairs.length);
    await Promise.all([
      ...pairs.map(pair => this.start(pair, pair.map(info))),
      ...lonely.map(ws => this.start([ws], [info(ws), makeBot(info(ws).mode, info(ws).country)])),
    ]);
    const busy = pairs.length + lonely.length >= MAX_PAIRS;
    if (this.queue.size) await this.ctx.storage.setAlarm(Date.now() + (busy ? 0 : WAIT_MS));
  }

  webSocketClose(ws: WebSocket) { this.queue.remove(ws, info(ws)); }
  webSocketError(ws: WebSocket) { this.queue.remove(ws, info(ws)); }
}

const info = (ws: WebSocket) => ws.deserializeAttachment() as Entrant;
