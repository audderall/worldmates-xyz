import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useRevalidator } from 'react-router';
import { Dither } from './Dither.tsx';

interface Reply { error?: string; devCode?: string; username?: string }

export default function Account({ signUp }: { signUp: boolean }) {
  const [email, setEmail] = useState(''); // set once a code has been sent
  const [devCode, setDevCode] = useState<string>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { revalidate } = useRevalidator();
  const verifying = signUp && email !== '';

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const res = await fetch(`/api/auth/${verifying ? 'verify' : signUp ? 'signup' : 'signin'}`, {
      method: 'POST',
      body: JSON.stringify({ ...fields, email: fields.email ?? email, guestId: localStorage.id }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as Reply | null | undefined;
    setBusy(false);
    if (!res?.ok) return setError(body?.error ?? 'Something went wrong. Try again.');
    if (signUp && !verifying) {
      setDevCode(body?.devCode);
      return setEmail(fields.email);
    }
    // the guest XP now belongs to the account, so the next guest starts fresh
    if (verifying && body?.username) {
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
        <h1>{verifying ? 'Check your mail' : signUp ? 'Join the arena' : 'Welcome back'}</h1>
        {verifying ? (
          <p>We sent a 6-digit code to <b>{email}</b></p>
        ) : (
          <ul>
            <li>Keep your name and XP on any device</li>
            <li>Climb the player leaderboard</li>
            <li>Score for your country</li>
          </ul>
        )}
      </div>
      <div className="auth">
        <h2>{verifying ? 'Enter your code' : signUp ? 'Sign up' : 'Log in'}</h2>
        <form key={String(verifying)} onSubmit={submit}>
          {verifying ? (
            <>
              <label>Code<input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" autoFocus /></label>
              {devCode && <small>Local development only, no email is sent. Your code is <b>{devCode}</b>.</small>}
            </>
          ) : (
            <>
              <label>{signUp ? 'Username' : 'Username or email'}<input name="username" required minLength={3} maxLength={signUp ? 16 : 254} pattern={signUp ? '[A-Za-z0-9_]+' : undefined} autoComplete="username" /></label>
              {signUp && <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>}
              <label>Password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete={signUp ? 'new-password' : 'current-password'} /></label>
              {signUp && <small>There is no password reset yet, so keep it somewhere safe.</small>}
            </>
          )}
          <p role="alert">{error}</p>
          <button className="go" disabled={busy}>{verifying ? 'VERIFY' : signUp ? 'SEND CODE' : 'LOG IN'}</button>
        </form>
        {verifying && <p><button type="button" onClick={() => setEmail('')}>Use a different email</button></p>}
        <p className="alt">
          {signUp ? <Link to="/login">I already have an account</Link> : <Link to="/signup">Create an account</Link>}
          <Link to="/">Play as guest</Link>
        </p>
      </div>
    </section>
  );
}
