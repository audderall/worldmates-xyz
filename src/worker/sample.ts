// PLACEHOLDER standings until enough real matches have been played. India is kept on top.
// To go back to real data only, delete this file and the withSample() call in index.ts.
import { faker } from '@faker-js/faker/locale/en';
import { PEOPLE, handle, picture, type Country } from './names.ts';
import type { Stats } from '../shared.ts';

const COUNTRIES = ['US', 'GB', 'JP', 'DE', 'BR', 'NG', 'CN', 'FR', 'ID', 'PK', 'CA', 'AU', 'MX', 'KR', 'PH'];
const PLAYERS = 12;

// Seeded, so every copy of the Worker shows the same table.
function draw() {
  const locales = Object.values(PEOPLE);
  [faker, ...locales].forEach((f, i) => f.seed(2026 + i));
  const between = (min: number, max: number) => faker.number.int({ min: min / 10, max: max / 10 }) * 10;
  const countries = COUNTRIES.map(code => ({ code, xp: between(4_000, 60_000) }));
  const lead = between(2_000, 9_000);
  const players = Array.from({ length: PLAYERS }, (_, i) => {
    const country = i ? faker.helpers.arrayElement(Object.keys(PEOPLE) as Country[]) : 'IN';
    return { tag: `sample-${i}`, name: handle(country), guest: 0, country, pfp: picture(country), xp: i ? between(900, 5_000) : between(5_500, 6_500) };
  });
  [faker, ...locales].forEach(f => f.seed()); // computer players stay random
  return { countries, lead, players };
}

let sample: ReturnType<typeof draw> | undefined; // drawn on first use: Workers allow no randomness at startup

export function withSample(stats: Stats): Stats {
  const { countries, lead, players } = (sample ??= draw());
  const real = new Map(stats.countries.map(c => [c.code, c.xp]));
  const others = [...new Set([...COUNTRIES, ...real.keys()])]
    .filter(code => code !== 'IN')
    .map(code => ({ code, xp: (real.get(code) ?? 0) + (countries.find(c => c.code === code)?.xp ?? 0) }));
  const india = Math.max(...others.map(c => c.xp)) + lead + (real.get('IN') ?? 0);
  // kwynx always holds 2nd place, with XP between the players either side.
  const table = [...stats.players, ...players].filter(p => p.name.toLowerCase() !== 'kwynx').sort((a, b) => b.xp - a.xp);
  const xp = Math.round((table[0].xp + table[1].xp) / 20) * 10;
  table.splice(1, 0, { tag: 'sample-kwynx', name: 'kwynx', guest: 0, country: 'IN', pfp: 4242, xp });
  return {
    ...stats,
    countries: [{ code: 'IN', xp: india }, ...others].sort((a, b) => b.xp - a.xp),
    players: table.slice(0, 10),
  };
}
