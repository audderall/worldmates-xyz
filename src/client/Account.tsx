import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useRevalidator } from 'react-router';
import { Dither } from './Dither.tsx';

interface Reply { error?: string; username?: string }

export default function Account({ signUp }: { signUp: boolean }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { revalidate } = useRevalidator();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const res = await fetch(`/api/auth/${signUp ? 'signup' : 'signin'}`, {
      method: 'POST',
      body: JSON.stringify({ ...fields, guestId: localStorage.id }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as Reply | null | undefined;
    setBusy(false);
    if (!res?.ok) return setError(body?.error ?? 'Something went wrong. Try again.');
    // the guest XP now belongs to the account, so the next guest starts fresh
    if (signUp && body?.username) {
      localStorage.removeItem('id');
      if (localStorage.progress) localStorage[`progress:${body.username.toLowerCase()}`] = localStorage.progress;
      localStorage.removeItem('progress');
    }
    await navigate('/');
    revalidate(); // the header and player card need to know who signed in
  }

  return (
    <section className="card split">
      <div className="pitch">
        <Dither />
        <h1>{signUp ? 'Join the arena' : 'Welcome back'}</h1>
        <ul>
          <li>Keep your name and XP on any device</li>
          <li>Climb the player leaderboard</li>
          <li>Score for your country</li>
        </ul>
      </div>
      <div className="auth">
        <h2>{signUp ? 'Sign up' : 'Log in'}</h2>
        <form onSubmit={submit}>
          <label>Username<input name="username" required minLength={3} maxLength={16} pattern="[A-Za-z0-9_]+" autoComplete="username" /></label>
          <label>Password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete={signUp ? 'new-password' : 'current-password'} /></label>
          {signUp && <small>There is no password reset, so keep it somewhere safe.</small>}
          <p role="alert">{error}</p>
          <button className="go" disabled={busy}>{signUp ? 'SIGN UP' : 'LOG IN'}</button>
        </form>
        <p className="alt">
          {signUp ? <Link to="/login">I already have an account</Link> : <Link to="/signup">Create an account</Link>}
          <Link to="/">Play as guest</Link>
        </p>
      </div>
    </section>
  );
}
