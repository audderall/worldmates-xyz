import { useState } from 'react';
import { Banner, Dither } from './Dither.tsx';

// pictures are copies of each person's GitHub avatar, so visitors' browsers never contact GitHub
const TEAM = [
  { name: 'audderall', pfp: '/team/audderall.jpg', wallet: 'EsPB6TyZmeHGuNzxcSAVtCnhVMfiiJazRvNFcYfhq8R6', pump: 'https://pump.fun/profile/Audderall' },
  { name: 'vimcube', pfp: '/team/vimcube.png', wallet: 'UeGhLF8cwKKJPkK5VvnpADnzVxswNvYFQK6ckNGvgMm', pump: 'https://pump.fun/profile/vimcube' },
];

// public addresses, shown in full so people can check them before sending anything

function Address({ title, address, href, open }: { title: string; address: string; href: string; open: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="address">
      <small>{title}</small>
      <code>{address}</code>
      <div className="row">
        <a className="navbtn board" href={href} target="_blank" rel="noreferrer">{open}</a>
        <button type="button" className="navbtn shuffle" onClick={() => navigator.clipboard.writeText(address).then(() => setCopied(true), () => {})}>{copied ? 'Copied' : 'Copy address'}</button>
      </div>
    </div>
  );
}

export default function Team() {
  return (
    <>
      <Banner title="Team" lively>The people behind worldmates</Banner>
      <ul className="team">
        {TEAM.map(({ name, pfp, wallet, pump }) => (
          <li key={name} className="card live">
            <Dither lively />
            <a href={`https://github.com/${name}`} target="_blank" rel="noreferrer">
              <img src={pfp} alt="" width="112" height="112" />
              <h2>@{name}</h2>
            </a>
            <Address title="Solana wallet" address={wallet} href={`https://solscan.io/account/${wallet}`} open="Solscan" />
            <a className="navbtn login pump" href={pump} target="_blank" rel="noreferrer">Pump.fun</a>
          </li>
        ))}
      </ul>
    </>
  );
}
