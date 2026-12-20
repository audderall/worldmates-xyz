import { Link, NavLink } from 'react-router';
import { Dither } from './Dither.tsx';

export default function Footer() {
  return (
    <footer>
      <div className="foot">
        <div>
          <Link className="logo" to="/"><img src="/logo.svg" alt="" width="48" height="48" />worldmates</Link>
          <p>Quick maths, worldwide. One rival, one clock, four choices.</p>
        </div>
        <nav aria-label="Footer">
          <NavLink className="navbtn board" to="/leaderboard">Leaderboard</NavLink>
          <NavLink className="navbtn shuffle" to="/team">Team</NavLink>
          <NavLink className="navbtn login" to="/privacy">Privacy</NavLink>
          <NavLink className="navbtn signup" to="/terms">Terms</NavLink>
        </nav>
      </div>
      <p className="copy">© {new Date().getFullYear()} worldmates · PRESS PLAY TO CONTINUE ▮</p>
      <Dither />
    </footer>
  );
}
