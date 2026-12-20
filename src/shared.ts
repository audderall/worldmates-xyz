// The protocol between browser and Worker.
export const OPS = ['plusminus', 'multiply', 'linear', 'quadratic'] as const;
export const DURATIONS = [30, 60] as const;
export type Op = (typeof OPS)[number];
export type Duration = (typeof DURATIONS)[number];
export type Mode = `${Op}-${Duration}`;
export const MODES: Mode[] = OPS.flatMap(op => DURATIONS.map(d => `${op}-${d}` as const));

export const USERNAME = /^[A-Za-z0-9_]{3,16}$/;
export const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,185}\.[^\s@]{2,}$/;
export const PASSWORD = /^.{8,128}$/;
export const GUEST_NAME = /^[\p{L}\p{N}_ -]{2,16}$/u;
export const AVATARS = 100_000;
/** A profile picture number; anything odd becomes the first one. */
export const NO_PFP = -1; // some computer and sample players have no picture
export const toPfp = (value: unknown) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n < AVATARS ? n : 0;
};

export interface Me { username: string; tag: string; xp: number }

export interface Rival { name: string; country: string; score: number; pfp: number }
export type ServerMessage =
  | { type: 'matched'; match: string }
  | { type: 'state'; n: number; question: string; choices: number[]; score: number; rival: Rival; msLeft: number; wrong?: boolean }
  | { type: 'end'; score: number; rival: Rival }
  | { type: 'cancelled' };
/** n is the question being answered, so a double tap is not counted twice. */
export interface Pick { n: number; choice: number }

export const xpFor = (score: number, rivalScore: number) => score * 10 + (score > rivalScore ? 50 : 0);

/** How the chosen country has done against one other. */
export interface Clash { rival: string; wins: number; losses: number; draws: number }

export interface Stats {
  lifetime: number;
  active: number;
  players: { tag: string; name: string; guest: number; country: string; xp: number; pfp: number }[];
  countries: { code: string; xp: number }[];
}

// SHOWN figures are padded while the site is new: they are not real usage.
/** Added to the real lifetime count, which was 2 when the shown figure was set to 104. */
export const LIFETIME_PADDING = 102;

/** "Active now", 24 to 38. It depends only on the clock, so everybody sees the same number. */
export function shownActive(now: number) {
  const point = (minute: number) => 24 + ((Math.imul(minute, 2654435761) >>> 16) % 15);
  const step = Math.floor(now / 5000) * 5000; // moves every 5s
  const minute = Math.floor(step / 60_000);
  return Math.round(point(minute) + (point(minute + 1) - point(minute)) * ((step % 60_000) / 60_000));
}
