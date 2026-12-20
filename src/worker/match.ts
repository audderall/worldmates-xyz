import { DurableObject } from 'cloudflare:workers';
import { xpFor, type Mode, type Op, type Pick, type ServerMessage } from '../shared.ts';
import { BOT_ACCURACY, botDelay, botHolds, nextScore, question, type Question } from './game.ts';
import type { Entrant } from './matchmaker.ts';

const COUNTDOWN_MS = 3000; // both browsers show the rival before the clock starts
const JOIN_MS = 30_000; // generous: a slow handshake must not cancel a match

interface Player { name: string; guest: boolean; bot?: boolean; country: string; pfp: number; score: number; n: number; joined: boolean }
interface State {
  op: Op;
  ms: number;
  endsAt: number | null;
  questions: Question[];
  firstMatch: boolean; // of the human facing a bot
  answeredAt: number; // when the human last answered
  players: Record<string, Player>;
}
export interface Result { id: string; name: string; guest: boolean; country: string; xp: number; pfp: number }

export class Match extends DurableObject<Env> {
  async create(mode: Mode, players: Entrant[]) {
    const [op, seconds] = mode.split('-') as [Op, string];
    const [human] = players;
    const firstMatch = players.some(p => p.bot) && !(await this.env.DB.prepare('SELECT 1 FROM players WHERE id = ?').bind(human.id).first());
    await this.save({
      firstMatch,
      answeredAt: 0,
      op,
      ms: Number(seconds) * 1000,
      endsAt: null,
      questions: [],
      players: Object.fromEntries(players.map(p => [p.id, { name: p.name, guest: p.guest, bot: p.bot, country: p.country, pfp: p.pfp, score: 0, n: 0, joined: !!p.bot }])),
    });
    await this.ctx.storage.setAlarm(Date.now() + JOIN_MS);
  }

  private load() { return this.ctx.storage.get<State>('state'); }
  private save(state: State) { return this.ctx.storage.put('state', state); }

  async fetch(request: Request): Promise<Response> {
    // the Worker has already worked out who this is
    const id = new URL(request.url).searchParams.get('id')!;
    const state = await this.load();
    if (!state?.players[id]) return new Response('Not your match', { status: 403 });

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [id]);
    state.players[id].joined = true;

    const starting = !state.endsAt && Object.values(state.players).every(p => p.joined);
    if (starting) {
      state.endsAt = Date.now() + COUNTDOWN_MS + state.ms;
      await this.wake(state, COUNTDOWN_MS);
    }
    if (state.endsAt) for (const pid of starting ? Object.keys(state.players) : [id]) this.sendState(state, pid);
    await this.save(state);
    return new Response(null, { status: 101, webSocket: client });
  }

  private send(id: string, message: ServerMessage) {
    for (const ws of this.ctx.getWebSockets(id)) {
      try { ws.send(JSON.stringify(message)); } catch {}
    }
  }

  private view(state: State, id: string) {
    const [, rival] = Object.entries(state.players).find(([pid]) => pid !== id)!;
    return { score: state.players[id].score, rival: { name: rival.guest ? `${rival.name} (guest)` : rival.name, country: rival.country, score: rival.score, pfp: rival.pfp } };
  }

  private sendState(state: State, id: string, wrong?: boolean) {
    const n = state.players[id].n;
    const { text, choices } = (state.questions[n] ??= question(state.op)); // same sequence for both
    this.send(id, { type: 'state', n, question: text, choices, ...this.view(state, id), msLeft: state.endsAt! - Date.now(), wrong });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > 64) return;
    let pick: Pick;
    try { pick = JSON.parse(message); } catch { return; }

    const [id] = this.ctx.getTags(ws);
    const state = await this.load();
    // no picks during the countdown or after time is up
    if (!state?.endsAt || Date.now() >= state.endsAt || Date.now() < state.endsAt - state.ms) return;
    const player = state.players[id];
    if (pick?.n !== player.n) return; // stale or repeated tap

    state.answeredAt = Date.now();
    const correct = pick.choice === state.questions[player.n].answer;
    player.score = nextScore(player.score, correct);
    player.n++;
    for (const pid of Object.keys(state.players)) this.sendState(state, pid, pid === id ? !correct : undefined);
    await this.save(state);
  }

  private bot(state: State) {
    return Object.entries(state.players).find(([, p]) => p.bot);
  }

  // one alarm serves both the bot's next answer and the final whistle
  private wake(state: State, extra = 0) {
    const next = this.bot(state) ? Date.now() + extra + botDelay(state.op) : Infinity;
    return this.ctx.storage.setAlarm(Math.min(next, state.endsAt!));
  }

  private async botMove(state: State, botId: string, bot: Player) {
    const [humanId, human] = Object.entries(state.players).find(([id]) => id !== botId)!;
    const idle = Date.now() - Math.max(state.answeredAt, state.endsAt! - state.ms);
    if (!botHolds(state.firstMatch, bot.score, human.score, idle)) {
      bot.score = nextScore(bot.score, Math.random() < BOT_ACCURACY);
      bot.n++;
      this.sendState(state, humanId);
      await this.save(state);
    }
    await this.wake(state);
  }

  async alarm() {
    const state = await this.load();
    if (!state) return;
    const bot = this.bot(state);
    if (bot && state.endsAt && Date.now() < state.endsAt) return this.botMove(state, ...bot);
    const ids = Object.keys(state.players);
    if (state.endsAt) {
      // at-least-once: a retry after a successful send can count a match twice
      const results: Result[] = ids.filter(id => !state.players[id].bot).map(id => {
        const { score, rival } = this.view(state, id);
        const { name, guest, country, pfp } = state.players[id];
        return { id, name, guest, country, pfp, xp: xpFor(score, rival.score) };
      });
      await this.env.RESULTS.send(results);
    }
    for (const id of ids) {
      this.send(id, state.endsAt ? { type: 'end', ...this.view(state, id) } : { type: 'cancelled' });
      for (const ws of this.ctx.getWebSockets(id)) ws.close(1000, 'over');
    }
    await this.ctx.storage.deleteAll();
  }

  webSocketClose() {} // a dropped player can reconnect until the timer ends
}
