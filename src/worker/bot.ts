// Computer players for when no human is waiting. Names come from Faker's per-country lists.
import { faker as de } from '@faker-js/faker/locale/de';
import { faker as enAU } from '@faker-js/faker/locale/en_AU';
import { faker as enCA } from '@faker-js/faker/locale/en_CA';
import { faker as enGB } from '@faker-js/faker/locale/en_GB';
import { faker as enIN } from '@faker-js/faker/locale/en_IN';
import { faker as enNG } from '@faker-js/faker/locale/en_NG';
import { faker as enUS } from '@faker-js/faker/locale/en_US';
import { faker as esMX } from '@faker-js/faker/locale/es_MX';
import { faker as fr } from '@faker-js/faker/locale/fr';
import { faker as idID } from '@faker-js/faker/locale/id_ID';
import { faker as ptBR } from '@faker-js/faker/locale/pt_BR';
import type { Entrant } from './matchmaker.ts';
import { AVATARS, type Mode } from '../shared.ts';

const PEOPLE = { IN: enIN, US: enUS, GB: enGB, DE: de, BR: ptBR, NG: enNG, FR: fr, MX: esMX, ID: idID, CA: enCA, AU: enAU };

export function makeBot(mode: Mode, rivalCountry: string): Entrant {
  const countries = (Object.keys(PEOPLE) as (keyof typeof PEOPLE)[]).filter(c => c !== rivalCountry);
  const country = countries[Math.floor(Math.random() * countries.length)];
  const name = PEOPLE[country].person.firstName().slice(0, 16); // same limit as human names
  return { id: crypto.randomUUID(), name, guest: false, country, mode, pfp: Math.floor(Math.random() * AVATARS), since: Date.now(), bot: true };
}
