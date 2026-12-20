import { AvatarPicker } from './Avatar.tsx';
import { Dither } from './Dither.tsx';
import { levelFor, levelStart, tierFor, type Progress } from './progress.ts';

export default function PlayerCard({ progress }: { progress: Progress }) {
  const level = levelFor(progress.xp);
  const from = levelStart(level), to = levelStart(level + 1);
  const stats = { Streak: progress.streak, Wins: progress.wins, Played: progress.played };
  return (
    <section className="card live player">
      <Dither />
      <div className="who">
        <AvatarPicker />
        <div className="grow">
          <h2>{tierFor(level)} <span className="level">LVL {level}</span></h2>
          <progress max={to - from} value={progress.xp - from} aria-label="Progress to next level" />
          <small>{progress.xp - from} / {to - from} XP to level {level + 1}</small>
        </div>
      </div>
      <dl>
        {Object.entries(stats).map(([name, value]) => (
          <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}
