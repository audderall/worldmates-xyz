import { Banner } from './Dither.tsx';

const UPDATED = '20 December 2026';

export function Privacy() {
  return (
    <>
      <Banner title="Privacy policy" lively>Last updated {UPDATED}</Banner>
      <article className="card legal">
        <h2>What we store</h2>
        <ul>
          <li><b>Guests:</b> a random player ID, the name and profile picture you pick, and your match XP.</li>
          <li><b>Accounts:</b> your username, email address and a salted hash of your password. We never store the password itself. Your picture and match XP are stored too.</li>
          <li><b>Your country</b>, worked out by Cloudflare from your connection.</li>
          <li><b>Your IP address</b> is used to limit sign-up and log-in attempts.</li>
        </ul>
        <h2>What others can see</h2>
        <p>Your player name, profile picture, country and XP can appear on the public leaderboard and to your rival during a match. Your email is never shown.</p>
        <h2>Cookies and browser storage</h2>
        <p>Logging in sets one cookie that lasts 30 days. Your browser also keeps your guest ID, guest name, picture, theme, sound setting, level and streaks. There are no advertising or analytics cookies.</p>
        <h2>Who processes it</h2>
        <p>The service runs on Cloudflare, which hosts it, stores the data, sends the verification email and keeps sampled technical logs. We do not sell your data.</p>
        <h2>How long, and deletion</h2>
        <p>Account and leaderboard data is kept until it is deleted. Unconfirmed sign-ups and expired sessions are removed automatically. There is no self-service deletion yet, so ask the operator of this site.</p>
      </article>
    </>
  );
}

export function Terms() {
  return (
    <>
      <Banner title="Terms of use" lively>Last updated {UPDATED}</Banner>
      <article className="card legal">
        <h2>Computer players</h2>
        <p>If no one is waiting, your rival may be a computer player with a made-up name and country. Matches against them earn you XP, but they are not counted as users or on any leaderboard.</p>
        <h2>Playing fair</h2>
        <p>Do not use scripts, bots or multiple accounts to win matches or climb the leaderboard. Do not attack or overload the service.</p>
        <h2>Names</h2>
        <p>Do not pick a name that is offensive or pretends to be someone else. We may rename or remove accounts that do.</p>
        <h2>Your account</h2>
        <p>Keep your password safe. You are responsible for what happens under your account.</p>
        <h2>The service</h2>
        <p>worldmates is free and provided as is. It may change, go offline or reset scores, and we do not promise it will always be available or error-free.</p>
        <h2>Changes</h2>
        <p>These terms may be updated. Continuing to play after a change means you accept it.</p>
      </article>
    </>
  );
}
