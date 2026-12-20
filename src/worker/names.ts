// Handles for computer and sample players: the kind people type into a game, not their full name.
// First names come from Faker's per-country lists.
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
import { AVATARS, NO_PFP } from '../shared.ts';

export const PEOPLE = { IN: enIN, US: enUS, GB: enGB, DE: de, BR: ptBR, NG: enNG, FR: fr, MX: esMX, ID: idID, CA: enCA, AU: enAU };
export type Country = keyof typeof PEOPLE;

const ADJECTIVES = ['silent', 'dark', 'lazy', 'turbo', 'sneaky', 'salty', 'frosty', 'crazy', 'tiny', 'mad', 'toxic', 'lucky', 'sleepy', 'hyper', 'void', 'pixel'];
const NOUNS = ['fox', 'wolf', 'ninja', 'panda', 'potato', 'ghost', 'duck', 'tiger', 'wizard', 'noob', 'toast', 'cube', 'goblin', 'mango', 'byte', 'sniper'];

/** About six in ten have a picture, the rest the blank one. */
export function picture(country: Country) {
  const { datatype, number } = PEOPLE[country];
  return datatype.boolean(0.6) ? number.int(AVATARS - 1) : NO_PFP;
}

export function handle(country: Country): string {
  const { person, helpers, number } = PEOPLE[country];
  // plain a-z, one word: "María José" becomes "maria"
  const name = person.firstName().split(/[ -]/)[0].normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase().slice(0, 10) || 'player';
  const adjective = helpers.arrayElement(ADJECTIVES);
  const noun = helpers.arrayElement(NOUNS);
  const digits = number.int({ min: 1, max: 99 });
  const year = String(number.int({ min: 5, max: 12 })).padStart(2, '0');
  const Name = name[0].toUpperCase() + name.slice(1);
  // mostly plain name-based handles, as on any real site; the gamer ones are the minority
  return helpers.weightedArrayElement([
    { weight: 3, value: name },
    { weight: 4, value: `${name}${digits}` },
    { weight: 2, value: `${name}${year}` },
    { weight: 2, value: `${Name}${digits}` },
    { weight: 2, value: `${name}_` },
    { weight: 2, value: `${name}_${digits}` },
    { weight: 1, value: `${name}${name.at(-1)!.repeat(2)}` },
    { weight: 1, value: `_${name}` },
    { weight: 1, value: `itz${name}` },
    { weight: 1, value: `${name}xd` },
    { weight: 1, value: `${name}_${noun}` },
    { weight: 1, value: `${adjective}${noun}${digits}` },
    { weight: 1, value: `${Name}The${noun[0].toUpperCase()}${noun.slice(1)}` },
  ]).slice(0, 16);
}
