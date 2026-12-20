import { shownActive } from './src/shared.ts';
import assert from 'node:assert';
import { BOT_PATIENCE_MS, botHolds, clash, nextScore, question } from './src/worker/game.ts';
import { EMPTY, finishMatch, levelFor, levelStart } from './src/client/progress.ts';
import { xpFor } from './src/shared.ts';
import { Queue } from './src/worker/queue.ts';
import { OPS } from './src/shared.ts';
import { solve } from './solve.ts';

for (const op of OPS) {
  for (let i = 0; i < 10000; i++) {
    const { text, answer, choices } = question(op);
    assert.strictEqual(solve(text), answer, text);
    assert(choices.includes(answer) && new Set(choices).size === 4, text);
    if (op === 'plusminus' || op === 'multiply') assert(choices.every(c => c >= 0), text);
  }
}
assert.strictEqual(nextScore(0, false), 0);
assert.strictEqual(nextScore(2, false), 1);
assert.strictEqual(xpFor(5, 3), 100);
assert.strictEqual(xpFor(3, 3), 30);
for (let level = 1; level < 50; level++) assert.strictEqual(levelFor(levelStart(level)), level);
const win = finishMatch({ ...EMPTY, streak: 2 }, 20, 3);
assert(win.gained === 250 && win.levelUp && win.next.streak === 3);
assert.strictEqual(finishMatch(win.next, 1, 2).next.streak, 0);

// a first match: the bot stays behind while the newcomer plays, not once they stop
assert(botHolds(true, 2, 3, 1000));
assert(!botHolds(true, 1, 3, 1000));
assert(!botHolds(true, 2, 3, BOT_PATIENCE_MS));
assert(!botHolds(false, 9, 0, 0));
const waiting = new Queue<number>();
waiting.add(1, { id: 'a', country: 'IN', since: 1 });
waiting.add(2, { id: 'b', country: 'IN', since: 100 });
assert.deepStrictEqual([waiting.takeWhere(e => e.since! < 50, 10), waiting.size], [[1], 1]);

assert.deepStrictEqual(clash({ country: 'US', xp: 50 }, { country: 'IN', xp: 200 }), { a: 'IN', b: 'US', aWins: 1, bWins: 0, draws: 0 });
assert.strictEqual(clash({ country: 'IN', xp: 1 }, { country: 'IN', xp: 2 }), null);
assert.strictEqual(clash({ country: 'US', xp: 30 }, { country: 'IN', xp: 30 })?.draws, 1);

// 20,000 players arriving at once, 90% from one country
const queue = new Queue<number>();
const player = (i: number) => ({ id: `p${i}`, country: i % 10 ? 'IN' : 'US' });
const seen = new Set<number>();
const started = performance.now();
for (let i = 0; i < 20_000; i++) {
  const rival = queue.takeRival(player(i));
  if (rival === undefined) queue.add(i, player(i));
  else {
    assert.notStrictEqual(player(rival).country, player(i).country);
    seen.add(rival).add(i);
  }
}
while (queue.size > 1) {
  const pairs = queue.takePairs(500);
  assert(pairs.length > 0 && pairs.length <= 500);
  for (const [a, b] of pairs) seen.add(a).add(b);
}
assert.strictEqual(seen.size + queue.size, 20_000);
assert(performance.now() - started < 2000, 'matchmaking is too slow');
const shown = Array.from({ length: 20_000 }, (_, i) => shownActive(1_800_000_000_000 + i * 5000));
assert.deepStrictEqual([Math.min(...shown), Math.max(...shown)], [24, 38]);

console.log('ok');
