// Levels and streaks, kept in this browser. The leaderboard XP is the server's.
import { xpFor } from '../shared.ts';

export interface Progress { xp: number; wins: number; played: number; streak: number }
export const EMPTY: Progress = { xp: 0, wins: 0, played: 0, streak: 0 };

const TIERS = ['Bronze', 'Silver', 'Gold', 'Diamond', 'Legend'];
export const levelFor = (xp: number) => 1 + Math.floor(Math.sqrt(xp / 100));
export const levelStart = (level: number) => 100 * (level - 1) ** 2;
export const tierFor = (level: number) => TIERS[Math.min(TIERS.length - 1, Math.floor((level - 1) / 5))];

export function finishMatch(p: Progress, score: number, rivalScore: number) {
  const won = score > rivalScore;
  const next: Progress = { xp: p.xp + xpFor(score, rivalScore), wins: p.wins + Number(won), played: p.played + 1, streak: won ? p.streak + 1 : 0 };
  return { next, gained: next.xp - p.xp, levelUp: levelFor(next.xp) > levelFor(p.xp) };
}

// one record per account, plus one for guest play
export const progressKey = (username?: string) => (username ? `progress:${username.toLowerCase()}` : 'progress');

export const load = (username?: string, serverXp = 0): Progress => {
  let saved = EMPTY;
  try { saved = { ...EMPTY, ...JSON.parse(localStorage[progressKey(username)]) }; } catch {}
  return { ...saved, xp: Math.max(saved.xp, serverXp) };
};
