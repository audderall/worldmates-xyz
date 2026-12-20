import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, NavLink, Outlet, useLocation, useRevalidator } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { shownActive, type Me } from '../shared.ts';
import { useMe, useStats, whoami } from './data.ts';
import { Skeleton, SkeletonRows } from './Skeleton.tsx';
import Account from './Account.tsx';
import Battle from './Battle.tsx';
import Footer from './Footer.tsx';
import { Privacy, Terms } from './Legal.tsx';
import { Dither } from './Dither.tsx';
import Play from './Play.tsx';
import Team from './Team.tsx';
import Leaderboard, { playerRows, Ranking } from './Leaderboard.tsx';
import PlayerCard from './PlayerCard.tsx';
import { load } from './progress.ts';
import { muted } from './sound.ts';
import './style.css';

function AccountLinks() {
  const me = useMe();
  const { revalidate } = useRevalidator();
  if (me === undefined) return <Skeleton w="9rem" h="2.25rem" />;
  if (!me) {
    return (
      <>
        <Link className="navbtn login wide-only" to="/login">Log in</Link>
        <Link className="navbtn signup" to="/signup">Sign up</Link>
      </>
    );
  }
  const signOut = async () => {
    await fetch('/api/auth/signout', { method: 'POST' });
    revalidate();
  };
  return (
    <>
      <span><b>{me.username}</b></span>
      <button type="button" onClick={signOut}>Log out</button>
    </>
  );
}

function ThemeButton() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const other = theme === 'dark' ? 'light' : 'dark';
  const toggle = () => {
    document.documentElement.dataset.theme = localStorage.theme = other;
    setTheme(other);
  };
  return <button type="button" className="theme" onClick={toggle} aria-label={`Switch to ${other} mode`} title={`Switch to ${other} mode`}><svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
    <path d={theme === 'dark' ? 'M5 5h6v6H5zM7 0h2v3H7zM7 13h2v3H7zM0 7h3v2H0zM13 7h3v2h-3zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2z' : 'M5 1h5v2H8v2H6v6h2v2h4v-2h3v2h-2v2H5v-2H3v-2H1V5h2V3h2z'} />
  </svg></button>;
}

function SoundButton() {
  const [off, setOff] = useState(muted);
  const toggle = () => {
    localStorage.muted = off ? '' : '1';
    setOff(!off);
  };
  const action = off ? 'Turn sound on' : 'Turn sound off';
  // a pixel speaker, with waves when on and a cross when off
  return <button type="button" className="theme" onClick={toggle} aria-label={action} title={action}><svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
    <path d={'M1 5h3v6H1zM4 4h2v8H4zM6 2h2v12H6z' + (off ? 'M9 5h2v2H9zM13 5h2v2h-2zM11 7h2v2h-2zM9 9h2v2H9zM13 9h2v2h-2z' : 'M10 5h2v6h-2zM13 2h2v12h-2z')} />
  </svg></button>;
}

function Header() {
  const [open, setOpen] = useState(false);
  const me = useMe();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]); // following a link closes the menu

  return (
    <header onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
      <Link className="logo" to="/"><img src="/logo.svg" alt="" width="36" height="36" />worldmates</Link>
      <nav id="menu" className={open ? 'open' : undefined}>
        <NavLink className="navbtn board" to="/leaderboard">Leaderboard</NavLink>
        <AccountLinks />
        <SoundButton />
      </nav>
      <div className="tools">
        {me === null && <Link className="navbtn login phone-only" to="/login">Log in</Link>}
        <ThemeButton />
        <button type="button" className="burger" aria-label="Menu" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
            <path d={open ? 'M2 2h3v3H2zM5 5h3v3H5zM8 8h3v3H8zM11 11h3v3h-3zM11 2h3v3h-3zM8 5h3v3H8zM5 8h3v3H5zM2 11h3v3H2z' : 'M1 2h14v3H1zM1 7h14v3H1zM1 12h14v3H1z'} />
          </svg>
        </button>
      </div>
    </header>
  );
}

function Layout() {
  return (
    <>
      <Header />
      <main><Outlet /></main>
      <Footer />
    </>
  );
}

function ActiveNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <>{shownActive(now)}</>;
}

function Home() {
  const me = useMe();
  // remount on sign in or out, so progress is read for the right person
  return <Arena key={me?.username ?? ''} me={me} />;
}

function Arena({ me }: { me: Me | null | undefined }) {
  const live = useStats();
  const myTag = me?.tag ?? localStorage.id?.slice(0, 6);
  const progress = load(me?.username, me?.xp);
  return (
    <>
      <div className="arena">
        <Play me={me ?? null} />
        <aside>
          {me === undefined ? <div className="card"><Skeleton h="9rem" /></div> : <PlayerCard progress={progress} />}
          <section className="stats">
            <div className="card live"><Dither /><small>Lifetime users</small><b>{live ? live.lifetime.toLocaleString() : <Skeleton w="5rem" h="1.3rem" />}</b></div>
            <div className="card live"><Dither /><small><i className="dot" /> Active now</small><b><ActiveNow /></b></div>
          </section>
          <h2>Leaderboard</h2>
          {live ? <Ranking heading="Player" rows={playerRows(live, myTag)} /> : <SkeletonRows />}
          <p className="note">Includes sample players and scores while we are new.</p>
        </aside>
      </div>
    </>
  );
}

function Boards() {
  const stats = useStats();
  const me = useMe();
  return <Leaderboard stats={stats} myTag={me?.tag ?? localStorage.id?.slice(0, 6)} />;
}

const router = createBrowserRouter([
  {
    id: 'root',
    loader: () => ({ me: whoami() }), // not awaited: nothing waits on the server to draw
    Component: Layout,
    HydrateFallback: () => null,
    children: [
      { path: '/', Component: Home },
      { path: '/login', element: <Account key="login" signUp={false} /> },
      { path: '/signup', element: <Account key="signup" signUp /> },
      { path: '/battle/:mode', Component: Battle },
      { path: '/team', Component: Team },
      { path: '/privacy', Component: Privacy },
      { path: '/terms', Component: Terms },
      { path: '/leaderboard', Component: Boards },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);
