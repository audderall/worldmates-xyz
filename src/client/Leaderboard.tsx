import { useEffect, useState } from 'react';
import type { Clash, Stats } from '../shared.ts';
import { Avatar } from './Avatar.tsx';
import { ALL_COUNTRIES, label } from './country.ts';
import CountryPicker from './CountryPicker.tsx';
import { Banner } from './Dither.tsx';
import { SkeletonRows } from './Skeleton.tsx';

export interface Row { key: string; label: string; xp: number; me?: boolean; pfp?: number }

export function Ranking({ heading, rows }: { heading: string; rows: Row[] }) {
  if (!rows.length) return <p className="note">No matches played yet.</p>;
  return (
    <table>
      <thead><tr><th>#</th><th>{heading}</th><th>XP</th></tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.key} className={r.me ? 'me' : undefined}>
            <td>{i < 3 ? <span className={`rank r${i + 1}`}>{i + 1}</span> : i + 1}</td><td>{r.pfp !== undefined && <Avatar id={r.pfp} size={22} />} {r.label}</td><td>{r.xp.toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// the ones drawn for the XP comparisons; the picker offers every country
const COUNTRIES = ['IN', 'US', 'GB', 'JP', 'DE', 'BR', 'NG', 'CN', 'FR', 'ID', 'PK', 'CA', 'AU', 'MX', 'KR', 'PH'];

function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const countryName = (code: string) => label(code).replace(/^\S+ /, '');
const EVERY = [...ALL_COUNTRIES].sort((a, b) => countryName(a).localeCompare(countryName(b)));

function ClashCard({ home, rival, a, b, unit, verdict }: { home: string; rival: string; a: number; b: number; unit: string; verdict: string }) {
  return (
    <article className="card clash">
      <div className="row"><span>{label(home)}</span><span>{label(rival)}</span></div>
      <div className="row"><b>{a.toLocaleString()}</b><small>{unit}</small><b>{b.toLocaleString()}</b></div>
      <div className={a + b ? 'tug' : 'tug empty'} aria-hidden="true"><i style={{ width: `${a + b ? (a / (a + b)) * 100 : 50}%` }} /></div>
      <p>{verdict}</p>
    </article>
  );
}

function Versus({ countries }: { countries: Stats['countries'] }) {
  const all = [...new Set([...COUNTRIES, ...countries.map(c => c.code)])].filter(code => code !== 'XX');
  const [home, setHome] = useState(() => localStorage.clashCountry ?? 'IN');
  const [played, setPlayed] = useState<Clash[]>(); // undefined while loading
  const [order, setOrder] = useState(() => shuffled(all)); // kept while the XP refreshes
  const xp = (code: string) => countries.find(c => c.code === code)?.xp ?? 0;

  useEffect(() => {
    let stale = false;
    fetch(`/api/rivals/${home}`)
      .then(async res => (res.ok ? ((await res.json()) as Clash[]) : []))
      .then(rows => stale || setPlayed(rows.sort((x, y) => y.wins + y.losses + y.draws - (x.wins + x.losses + x.draws))))
      .catch(() => stale || setPlayed([]));
    return () => { stale = true; };
  }, [home, countries]);

  const pickHome = (code: string) => {
    if (code === home) return;
    setPlayed(undefined);
    setHome((localStorage.clashCountry = code));
  };
  const others = order.filter(code => code !== home && !played?.some(p => p.rival === code)).slice(0, 4);

  return (
    <>
      <div className="row picker">
        <CountryPicker countries={EVERY} value={home} onChange={pickHome} />
        <button type="button" className="navbtn shuffle" onClick={() => setOrder(shuffled(all))}>Shuffle</button>
      </div>

      <h2>Head to head</h2>
      {!played ? (
        <SkeletonRows rows={3} />
      ) : played.length ? (
        <div className="clashes">
          {played.map(p => (
            <ClashCard key={p.rival} home={home} rival={p.rival} a={p.wins} b={p.losses} unit="wins"
              verdict={`${p.wins + p.losses + p.draws} played, ${p.draws} drawn`} />
          ))}
        </div>
      ) : (
        <p className="note">No matches between {label(home)} and another country yet.</p>
      )}

      <h2>Compare XP</h2>
      <div className="clashes">
        {others.map(rival => {
          const a = xp(home), b = xp(rival);
          return (
            <ClashCard key={rival} home={home} rival={rival} a={a} b={b} unit="XP"
              verdict={a === b ? (a ? 'Dead level' : 'No XP yet') : `${label(a > b ? home : rival)} leads by ${Math.abs(a - b).toLocaleString()}`} />
          );
        })}
      </div>
    </>
  );
}

export default function Leaderboard({ stats, myTag }: { stats?: Stats; myTag?: string }) {
  return (
    <>
      <Banner title="Leaderboard">Every match adds XP to you and your flag.</Banner>
      <p className="note">Includes sample players and scores while we are new.</p>
      <div className="boards">
        <section>
          <h2>Top players</h2>
          {stats ? <Ranking heading="Player" rows={playerRows(stats, myTag)} /> : <SkeletonRows />}
        </section>
        <section>
          <h2>Top countries</h2>
          {stats ? <Ranking heading="Country" rows={stats.countries.map(c => ({ key: c.code, xp: c.xp, label: label(c.code) }))} /> : <SkeletonRows />}
        </section>
      </div>
      {stats ? <Versus countries={stats.countries} /> : <SkeletonRows rows={4} />}
    </>
  );
}

export const playerRows = (stats: Stats, myTag?: string): Row[] =>
  stats.players.map(p => ({ key: p.tag, xp: p.xp, me: p.tag === myTag, pfp: p.pfp, label: `${label(p.country, false)} @${p.name}${p.guest ? ' (guest)' : ''}` }));
