# worldmates-xyz

Compete on world level to stay better at mathematics.

Live 1 vs 1 maths matches (plus/minus, multiply, linear or quadratic equations), player and country leaderboards.

## Stack

React + React Router (client), Hono on Cloudflare Workers (API, accounts), one Durable Object per match, D1 for leaderboards, a Queue to batch writes.

## Run

    npm install
    npm run dev        # open two browsers to play each other
    npm test           # game logic
    npm run test:e2e   # a full 60s match, with dev running

The active-user count is refreshed by a cron, which does not fire on its own locally:
`curl http://localhost:5173/cdn-cgi/local/scheduled`

## Deploy

Needs a Workers Paid plan.

    npx cf d1 create --name worldmates   # put the id in cloudflare.config.ts and package.json
    npx cf queues create --queue-name worldmates-results
    npm run deploy

## Scale

Target: 20,000 concurrent players on Workers Paid. **Not yet proven on a deployed copy.**

| Part | Load at 20,000 players, one tap a second | Why it holds |
|---|---|---|
| Worker | stateless | scales out by itself |
| Match (Durable Object) | 10,000 objects, about 2 messages/s each | one per match, nothing shared |
| Matchmaker (Durable Object) | about 90 joins/s per mode | one per mode; finding a rival does not scan the queue |
| Queue | about 220 messages/s | one message per match, consumed 100 at a time |
| D1 | a few batched transactions/s, plus cached reads | matches never write to it directly |

To go further, shard the matchmaker by mode once a single one reports "overloaded".

Load test: `USERS=2000 RAMP=20 BASE=wss://your-worker node load.ts`. One machine runs out of ports
at around 8,000 simulated players, so use several machines to reach 20,000.

There is no login or bot detection, so scripted players can top the leaderboard.
