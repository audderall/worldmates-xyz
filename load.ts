// Simulated players who play one 30s or 60s blitz each, tapping once a second.
// USERS=10000 RAMP=20 BASE=ws://localhost:5199 node load.ts
import { MODES, type ServerMessage } from './src/shared.ts';
import { solve } from './solve.ts';

const base = process.env.BASE ?? 'ws://localhost:5199';
const users = Number(process.env.USERS ?? 2);
const ramp = Number(process.env.RAMP ?? 0) * 1000;
const latencies: number[] = [];
let finished = 0, failed = 0;
const reasons: Record<string, number> = {};

function player(i: number) {
  return new Promise<void>(resolve => {
    const id = crypto.randomUUID();
    const mode = MODES[Math.floor(i / 2) % MODES.length]; // neighbours share a mode, so everyone has a rival
    let done = false, sentAt = 0, ws: WebSocket;
    const finish = (why?: string) => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      if (why) { failed++; reasons[why] = (reasons[why] ?? 0) + 1; }
      else finished++;
      ws.close();
      resolve();
    };
    const timeout = setTimeout(() => finish('timeout'), ramp + 120_000);
    const open = (path: string) => {
      const next = (ws = new WebSocket(`${base}${path}?id=${id}`));
      const stage = path.split('/')[2];
      next.onerror = () => finish(`${stage} socket error`);
      next.onclose = () => { if (ws === next) setTimeout(() => finish(`${stage} closed early`), 2000); };
      next.onmessage = e => {
        const m: ServerMessage = JSON.parse(e.data);
        if (m.type === 'matched') open(`/api/match/${m.match}`);
        else if (m.type === 'end') finish();
        else if (m.type === 'cancelled') finish('cancelled');
        else if (sentAt !== -1) {
          if (sentAt) latencies.push(Date.now() - sentAt);
          sentAt = -1; // one tap in flight at a time
          setTimeout(() => {
            sentAt = Date.now();
            next.send(JSON.stringify({ n: m.n, choice: solve(m.question) }));
          }, 500 + Math.random() * 1000 + Math.max(0, m.msLeft - Number(mode.split('-')[1]) * 1000));
        }
      };
    };
    setTimeout(() => open(`/api/queue/${mode}`), (i / users) * ramp);
  });
}

await Promise.all(Array.from({ length: users }, (_, i) => player(i)));
latencies.sort((a, b) => a - b);
const pct = (p: number) => latencies[Math.floor((latencies.length - 1) * p)];
console.log({ users, finished, failed, taps: latencies.length, p50ms: pct(0.5), p99ms: pct(0.99), ...reasons });
process.exit(failed ? 1 : 0);
