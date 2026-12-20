// Our own pixel critters, drawn from a handful of rows. No uploads, so nothing to store or moderate.
import { useRef, useState } from 'react';
import { AVATARS, toPfp } from '../shared.ts';

// The picture number is the seed, so the same number always draws the same critter.
function critter(seed: number) {
  let state = seed + 1;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  for (let i = 0; i < 4; i++) random(); // neighbouring seeds start alike
  const hue = Math.floor(random() * 360);
  const body = random() < 0.5 ? '#fff' : `hsl(${(hue + 180) % 360} 95% 75%)`;
  // the left half, mirrored; denser towards the middle
  const rows = Array.from({ length: 7 }, (_, y) => [0.3, 0.55, 0.8, 0.9].map((chance, x) => (y === 3 && x === 2 ? 'eye' : random() < chance ? 'body' : '')));
  rows[3][1] = rows[3][3] = 'body';
  return { hue, body, rows };
}

export function Avatar({ id, size = 40 }: { id: number; size?: number }) {
  if (id < 0) { // no picture chosen
    return (
      <svg className="avatar" viewBox="-1 -1 10 9" width={size} height={size} shapeRendering="crispEdges" role="img" aria-label="No picture" style={{ background: 'var(--muted)' }}>
        <path fill="#fff" d="M3 0h2v1h1v2H5v1H3V3H2V1h1zM2 5h4v1h1v2H1V6h1z" />
      </svg>
    );
  }
  const { hue, body, rows } = critter(id);
  return (
    <svg className="avatar" viewBox="-1 -1 10 9" width={size} height={size} shapeRendering="crispEdges" role="img" aria-label={`Picture ${id}`} style={{ background: `hsl(${hue} 65% 48%)` }}>
      {rows.flatMap((row, y) => [...row, ...[...row].reverse()].map((cell, x) =>
        cell && <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={cell === 'eye' ? '#10121f' : body} />))}
    </svg>
  );
}

const randomPfp = () => Math.floor(Math.random() * AVATARS);
const batch = (keep: number) => [keep, ...Array.from({ length: 29 }, randomPfp)]; // yours stays first

/** The chosen picture, or a random one the first time. */
export const myPfp = () => toPfp((localStorage.pfp ??= String(randomPfp())));

export function AvatarPicker() {
  const menu = useRef<HTMLDivElement>(null);
  const [pfp, setPfp] = useState(myPfp);
  const [faces, setFaces] = useState(() => batch(myPfp()));
  return (
    <>
      <button type="button" className="pfp" popoverTarget="avatars" aria-label="Change profile picture"><Avatar id={pfp} size={52} /></button>
      <div id="avatars" popover="auto" ref={menu} className="menu">
        <div className="row">
          <h2>Pick your picture</h2>
          <button type="button" className="navbtn shuffle" onClick={() => setFaces(batch(pfp))}>Shuffle</button>
        </div>
        <div className="faces">
          {faces.map((face, i) => (
            <button type="button" key={`${i}-${face}`} aria-pressed={face === pfp} onClick={() => { localStorage.pfp = face; setPfp(face); menu.current?.hidePopover(); }}>
              <Avatar id={face} size={56} />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
