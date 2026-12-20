import { Banner, Dither } from './Dither.tsx';

// pictures are copies of each person's GitHub avatar, so visitors' browsers never contact GitHub
const TEAM = [
  { name: 'audderall', pfp: '/team/audderall.jpg' },
  { name: 'vimcube', pfp: '/team/vimcube.png' },
];

export default function Team() {
  return (
    <>
      <Banner title="Team" lively>The people behind worldmates</Banner>
      <ul className="team">
        {TEAM.map(({ name, pfp }) => (
          <li key={name} className="card live">
            <Dither lively />
            <a href={`https://github.com/${name}`} target="_blank" rel="noreferrer">
              <img src={pfp} alt="" width="112" height="112" />
              <h2>@{name}</h2>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
