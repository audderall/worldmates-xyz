import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { DURATIONS, OPS, type Duration, type Me, type Op } from '../shared.ts';
import { OP_INFO, TIME_NAMES } from './modes.ts';

/** Choosing what to play. The match itself is on /battle. */
export default function Play({ me }: { me: Me | null }) {
  const [guestName, setGuestName] = useState<string>(localStorage.guestName ?? '');
  const [op, setOp] = useState<Op>('plusminus');
  const [seconds, setSeconds] = useState<Duration>(30);
  const navigate = useNavigate();

  return (
    <section className="card">
      {!me && (
        <div className="guest">
          <label>
            Playing as guest
            <input value={guestName} maxLength={16} placeholder="Pick a name" autoComplete="nickname" onChange={e => setGuestName((localStorage.guestName = e.target.value))} />
          </label>
          <small><Link to="/signup">Sign up</Link> to keep your name and XP on any device.</small>
        </div>
      )}
      <div className="tiles" role="group" aria-label="Game type">
        {OPS.map(o => (
          <button type="button" key={o} className={`tile ${o}`} aria-pressed={o === op} onClick={() => setOp(o)}>
            <b>{OP_INFO[o].icon}</b>{OP_INFO[o].name}
          </button>
        ))}
      </div>
      <div className="tiles" role="group" aria-label="Length">
        {DURATIONS.map(d => (
          <button type="button" key={d} className={`tile t${d}`} aria-pressed={d === seconds} onClick={() => setSeconds(d)}>
            <b>{d}s</b>{TIME_NAMES[d]}
          </button>
        ))}
      </div>
      <button type="button" className="go" onClick={() => navigate(`/battle/${op}-${seconds}`)}>BATTLE!</button>
    </section>
  );
}
