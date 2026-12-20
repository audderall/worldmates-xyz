// PLACEHOLDER standings until enough real matches have been played. India is kept on top.
// To go back to real data only, delete this file and the withSample() call in main.tsx.
import type { Stats } from '../shared.ts';

const COUNTRIES = ['US', 'GB', 'JP', 'DE', 'BR', 'NG', 'CN', 'FR', 'ID', 'PK', 'CA', 'AU', 'MX', 'KR', 'PH'];
const NAMES = ['Aarav', 'Mia', 'Kenji', 'Lena', 'Mateo', 'Zara', 'Noah', 'Ife', 'Priya', 'Lucas', 'Sofia', 'Yuto'];
const between = (low: number, high: number) => Math.round((low + Math.random() * (high - low)) / 10) * 10;
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];

// drawn once per page load, so the 15s refresh does not reshuffle the table
const countries = COUNTRIES.map(code => ({ code, xp: between(4_000, 60_000) }));
const lead = between(2_000, 9_000);
const players = NAMES.map((name, i) => ({ tag: `sample-${i}`, name, guest: 0, pfp: between(0, 99_990), country: i ? pick(COUNTRIES) : 'IN', xp: i ? between(900, 5_000) : between(5_500, 6_500) }));

export function withSample(stats: Stats): Stats {
  const real = new Map(stats.countries.map(c => [c.code, c.xp]));
  const others = [...new Set([...COUNTRIES, ...real.keys()])]
    .filter(code => code !== 'IN')
    .map(code => ({ code, xp: (real.get(code) ?? 0) + (countries.find(c => c.code === code)?.xp ?? 0) }));
  const india = Math.max(...others.map(c => c.xp)) + lead + (real.get('IN') ?? 0);
  return {
    ...stats,
    countries: [{ code: 'IN', xp: india }, ...others].sort((a, b) => b.xp - a.xp),
    players: [...stats.players, ...players].sort((a, b) => b.xp - a.xp).slice(0, 10),
  };
}
