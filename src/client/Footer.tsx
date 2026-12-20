import { Link } from 'react-router';
import { Dither } from './Dither.tsx';

export default function Footer() {
  return (
    <footer>
      <Dither />
      <div className="foot">
        <div className="wrap">
          <div>
            <p className="logo"><img src="/logo.svg" alt="" width="40" height="40" />worldmates</p>
            <p className="note">Quick maths, worldwide. One rival, one clock, four choices.</p>
          </div>
          <nav aria-label="Footer">
            <Link className="navbtn board" to="/leaderboard">Leaderboard</Link>
            <Link className="navbtn login" to="/login">Log in</Link>
            <Link className="navbtn signup" to="/signup">Sign up</Link>
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms of use</Link>
          </nav>
        </div>
        <p className="wrap note">© {new Date().getFullYear()} worldmates · PRESS PLAY TO CONTINUE ▮</p>
      </div>
    </footer>
  );
}
