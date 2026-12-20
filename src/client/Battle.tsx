import { useEffect, useRef, useState } from 'react';
import { useMe } from './data.ts';
import { Link, Navigate, useParams } from 'react-router';
import { MODES, type Duration, type Mode, type Op, type Pick, type ServerMessage } from '../shared.ts';
import { Avatar, myPfp } from './Avatar.tsx';
import { label } from './country.ts';
import { play } from './sound.ts';
import { Dither } from './Dither.tsx';
import { OP_INFO, TIME_NAMES } from './modes.ts';
import { finishMatch, levelFor, load, progressKey } from './progress.ts';

type State = Extract<ServerMessage, { type: 'state' }>;
type Game =
  | { phase: 'queue' | 'starting' | 'lost' }
  | (State & { phase: 'playing'; startsAt: number; endsAt: number })
  | (Extract<ServerMessage, { type: 'end' }> & { phase: 'end' });
type Reward = ReturnType<typeof finishMatch>;

const playerId = (): string => (localStorage.id ||= crypto.randomUUID());
// the server ignores id and name when a session cookie is present
const url = (path: string) =>
  `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}?${new URLSearchParams({ id: playerId(), name: localStorage.guestName ?? '', pfp: String(myPfp()) })}`;

const FLAGS = ['IN', 'US', 'GB', 'JP', 'DE', 'BR', 'NG', 'FR', 'ID', 'CA', 'AU', 'MX', 'KR', 'PH'];
const RADAR = 11; // pixels per side

function Searching({ myName, found }: { myName: string; found: boolean }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 120);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="search">
      <div className="radar" aria-hidden="true">
        {Array.from({ length: RADAR * RADAR }, (_, i) => {
          const ring = Math.hypot((i % RADAR) - 5, Math.floor(i / RADAR) - 5);
          return <i key={i} style={{ animationDelay: `${ring * 0.12}s`, visibility: ring > 5.6 ? 'hidden' : undefined }} />;
        })}
      </div>
      <p className="question" role="status">{found ? 'Rival found!' : 'Finding a rival…'}</p>
      <div className="slots">
        <span><Avatar id={myPfp()} size={28} /> {myName}</span>
        <b>VS</b>
        <span aria-hidden="true">{found ? 'Get ready' : `${label(FLAGS[tick % FLAGS.length], false)} ???`}</span>
      </div>
      <p className="note">{Math.floor(tick * 0.12)}s</p>
    </div>
  );
}

export default function Battle() {
  const { mode } = useParams();
  if (!MODES.includes(mode as Mode)) return <Navigate to="/" replace />;
  return <Arena key={mode} mode={mode as Mode} />;
}

function Arena({ mode }: { mode: Mode }) {
  const [op, length] = mode.split('-') as [Op, string];
  const seconds = Number(length) as Duration;
  const me = useMe();
  const meRef = useRef(me); // the socket handler is made once, the user may arrive later
  meRef.current = me;
  const [game, setGame] = useState<Game>({ phase: 'queue' });
  const [now, setNow] = useState(Date.now);
  const [combo, setCombo] = useState(0);
  const [reward, setReward] = useState<Reward | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const retry = useRef<number | undefined>(undefined);
  // the socket handler outlives renders, so match bookkeeping lives in a ref
  const run = useRef({ n: 0, combo: 0 });

  const close = () => {
    clearTimeout(retry.current);
    if (!socket.current) return;
    socket.current.onclose = socket.current.onmessage = null;
    socket.current.close();
    socket.current = null;
  };
  useEffect(() => {
    join();
    return close;
  }, []);

  useEffect(() => {
    if (game.phase !== 'playing') return;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [game.phase]);

  const lost = () => setGame(g => (g.phase === 'end' ? g : { phase: 'lost' }));

  function open(path: string, onMessage: (m: ServerMessage) => void, onClose = lost) {
    close();
    const ws = (socket.current = new WebSocket(url(path)));
    ws.onmessage = e => onMessage(JSON.parse(e.data));
    ws.onclose = onClose;
  }

  function onMatch(m: ServerMessage) {
    if (m.type === 'state') {
      const r = run.current;
      if (m.n > r.n) { // my pick was scored; the rival's picks leave n alone
        r.n = m.n;
        r.combo = m.wrong ? 0 : r.combo + 1;
        setCombo(r.combo);
        play(m.wrong ? 'wrong' : 'correct');
      }
      const at = Date.now();
      setNow(at);
      setGame(g => ({ ...m, wrong: m.wrong ?? (g.phase === 'playing' && g.n === m.n ? g.wrong : undefined), phase: 'playing', startsAt: at + m.msLeft - seconds * 1000, endsAt: at + m.msLeft }));
    } else if (m.type === 'end') {
      const who = meRef.current;
      const result = finishMatch(load(who?.username, who?.xp), m.score, m.rival.score);
      localStorage[progressKey(who?.username)] = JSON.stringify(result.next);
      setReward(result);
      play(m.score > m.rival.score ? 'win' : m.score < m.rival.score ? 'lose' : 'draw');
      if (result.levelUp) play('levelUp');
      setGame({ ...m, phase: 'end' });
    } else setGame({ phase: 'lost' });
  }

  // A busy matchmaker drops the connection; retry after a random delay so
  // everyone does not come back at the same instant.
  function join(attempt = 0) {
    setGame({ phase: 'queue' });
    run.current = { n: 0, combo: 0 };
    setCombo(0);
    setReward(null);
    open(
      `/api/queue/${mode}`,
      m => {
        if (m.type !== 'matched') return;
        open(`/api/match/${m.match}`, onMatch);
        setGame({ phase: 'starting' });
        play('found');
      },
      () => {
        if (attempt >= 3) return lost();
        retry.current = window.setTimeout(() => join(attempt + 1), 1000 * (attempt + 1) * (0.5 + Math.random()));
      },
    );
  }

  const pick = (p: Pick) => socket.current?.send(JSON.stringify(p));
  const countdown = game.phase === 'playing' ? Math.ceil((game.startsAt - now) / 1000) : 0;
  const left = game.phase === 'playing' ? Math.max(0, Math.ceil((game.endsAt - now) / 1000)) : 0;

  useEffect(() => {
    if (game.phase === 'playing') play(countdown > 0 ? 'count' : 'go');
  }, [game.phase === 'playing' && Math.max(countdown, 0)]);
  useEffect(() => {
    if (left > 0 && left <= 5 && countdown <= 0) play('tick');
  }, [left]);

  // keys 1-4 pick an answer
  useEffect(() => {
    if (game.phase !== 'playing' || countdown > 0) return;
    const onKey = (e: KeyboardEvent) => {
      const choice = game.choices[Number(e.key) - 1];
      if (choice !== undefined && !e.repeat) pick({ n: game.n, choice });
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [game, countdown > 0]);

  const match = game.phase === 'playing' || game.phase === 'end' ? game : null;
  const handle = me?.username ?? localStorage.guestName?.trim();
  const myName = handle ? `@${handle}` : 'You';

  return (
    <div className="battle">
      <div className="row">
        <Link className="navbtn board" to="/">← Leave</Link>
        <b>{OP_INFO[op].name} · {seconds}s {TIME_NAMES[seconds]}</b>
      </div>
      <section className="card live stage">
        <Dither />
        <div>
          {(game.phase === 'queue' || game.phase === 'starting') && <Searching myName={myName} found={game.phase === 'starting'} />}

          {match && countdown <= 0 && (
            <>
              <div className="row versus">
                <span><Avatar id={myPfp()} size={28} /> {myName} <b>{match.score}</b></span>
                <span><b>{match.rival.score}</b> @{match.rival.name} {label(match.rival.country, false)} <Avatar id={match.rival.pfp} size={28} /></span>
              </div>
              <div className="tug" aria-hidden="true">
                <i style={{ width: `${((match.score + 1) / (match.score + match.rival.score + 2)) * 100}%` }} />
              </div>
            </>
          )}

          {game.phase === 'playing' && countdown > 0 && (
            <div className="intro" role="status">
              <div className="fighter left"><Avatar id={myPfp()} size={64} /><b>{myName}</b></div>
              <div className="count" key={countdown}>{countdown}</div>
              <div className="fighter right"><Avatar id={game.rival.pfp} size={64} /><b>@{game.rival.name}</b>{label(game.rival.country)}</div>
              <div className="wipe" aria-hidden="true">
                {Array.from({ length: 96 }, (_, i) => <i key={i} style={{ animationDelay: `${((i * 37) % 96) / 140}s` }} />)}
              </div>
            </div>
          )}

          {game.phase === 'playing' && countdown <= 0 && (
            <>
              <div className={left <= 5 ? 'timer low' : 'timer'}><i style={{ width: `${(left / seconds) * 100}%` }} /><span>{left}s</span></div>
              <p className="combo">{combo >= 2 && <span key={combo}>{combo} combo{combo >= 10 ? ' · unstoppable!' : combo >= 5 ? ' · blazing!' : ''}</span>}</p>
              {game.question.includes('x') && <p className="hint">{game.question.includes('x²') ? 'Find the larger root' : 'Solve for x'}</p>}
              <p key={game.n} className={game.wrong ? 'question shake' : 'question'} aria-live="polite">{game.question}</p>
              <div className="choices">
                {game.choices.map((choice, i) => (
                  <button type="button" key={`${game.n}-${choice}`} onClick={() => pick({ n: game.n, choice })}><kbd>{i + 1}</kbd>{choice}</button>
                ))}
              </div>
              <p role="status" className="verdict">{game.n > 0 && (game.wrong ? '✗ −1' : '✓ +1')}</p>
            </>
          )}

          {(game.phase === 'end' || game.phase === 'lost') && (
            <>
              <p className="question" role="status">
                {game.phase === 'end' ? (game.score > game.rival.score ? 'You win!' : game.score < game.rival.score ? 'You lose' : 'Draw') : 'Match lost'}
              </p>
              {game.phase === 'end' && reward && (
                <div className="reward">
                  <b>+{reward.gained} XP</b>
                  {reward.levelUp && <span>Level up: {levelFor(reward.next.xp)}!</span>}
                  {reward.next.streak >= 2 && <span>{reward.next.streak} wins in a row</span>}
                </div>
              )}
              {game.phase === 'end' && game.score > game.rival.score && (
                <div className="confetti" aria-hidden="true">
                  {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 8) / 10}s`, background: ['#ffd166', '#2f6bff', '#17a34a', '#e0483e'][i % 4] }} />)}
                </div>
              )}
              <button type="button" className="go" onClick={() => join()}>{game.phase === 'end' ? 'REMATCH' : 'TRY AGAIN'}</button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
