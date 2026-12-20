// Computer players for when no human is waiting.
import type { Entrant } from './matchmaker.ts';
import type { Mode } from '../shared.ts';
import { PEOPLE, handle, picture, type Country } from './names.ts';

export function makeBot(mode: Mode, rivalCountry: string): Entrant {
  const countries = (Object.keys(PEOPLE) as Country[]).filter(c => c !== rivalCountry);
  const country = countries[Math.floor(Math.random() * countries.length)];
  const name = handle(country);
  return { id: crypto.randomUUID(), name, guest: false, country, mode, pfp: picture(country), since: Date.now(), bot: true };
}
