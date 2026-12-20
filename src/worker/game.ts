import type { Op } from '../shared.ts';

export interface Question { text: string; answer: number; choices: number[] }

const MINUS = '−';
/** "+ 3" or "− 3" */
const term = (n: number, tail = '') => `${n < 0 ? MINUS : '+'} ${tail && Math.abs(n) === 1 ? '' : Math.abs(n)}${tail}`;

export function question(op: Op, rand: () => number = Math.random): Question {
  const n = (max: number) => 1 + Math.floor(rand() * max);
  const signed = (max: number) => (rand() < 0.5 ? -1 : 1) * n(max);
  let text: string, answer: number;
  const traps: number[] = []; // tempting wrong answers
  if (op === 'multiply') {
    const a = n(12), b = n(12);
    [text, answer] = [`${a} × ${b}`, a * b];
  } else if (op === 'linear') {
    const a = 1 + n(8), b = signed(20);
    answer = signed(10);
    text = `${a}x ${term(b)} = ${String(a * answer + b).replace('-', MINUS)}`;
    traps.push(-answer);
  } else if (op === 'quadratic') {
    const first = signed(9);
    let second = signed(9);
    while (second === first) second = signed(9);
    const sum = first + second;
    answer = Math.max(first, second); // the question asks for the larger root
    text = [`x²`, sum && term(-sum, 'x'), term(first * second), '= 0'].filter(Boolean).join(' ');
    traps.push(Math.min(first, second), -answer);
  } else {
    let a = n(50), b = n(50);
    if (rand() < 0.5) [text, answer] = [`${a} + ${b}`, a + b];
    else {
      if (b > a) [a, b] = [b, a];
      [text, answer] = [`${a} ${MINUS} ${b}`, a - b];
    }
  }

  // arithmetic answers are never negative, so their wrong options are not either
  const negatives = op === 'linear' || op === 'quadratic';
  const choices = [answer];
  const offer = (wrong: number) => {
    if (choices.length < 4 && (negatives || wrong >= 0) && !choices.includes(wrong)) {
      choices.splice(Math.floor(rand() * (choices.length + 1)), 0, wrong);
    }
  };
  traps.forEach(offer);
  while (choices.length < 4) offer(answer + signed(10));
  return { text, answer, choices };
}

/** A wrong pick costs a point, so tapping at random loses on average. */
export const nextScore = (score: number, correct: boolean) => Math.max(0, score + (correct ? 1 : -1));

interface Side { country: string; xp: number }

/** One match as a country-vs-country result, or null when it was not one. Higher XP means won. */
export function clash(x: Side, y: Side) {
  if (x.country === y.country || x.country === 'XX' || y.country === 'XX') return null;
  const [a, b] = x.country < y.country ? [x, y] : [y, x];
  return { a: a.country, b: b.country, aWins: Number(a.xp > b.xp), bWins: Number(b.xp > a.xp), draws: Number(a.xp === b.xp) };
}

// seconds a computer player takes per question, fastest and slowest
const BOT_PACE: Record<Op, [number, number]> = { plusminus: [2.5, 5], multiply: [3, 5.5], linear: [4, 7.5], quadratic: [6, 11] };
export const BOT_ACCURACY = 0.7; // slow and fallible on purpose: a focused player should win
export const BOT_PATIENCE_MS = 6000;

export function botDelay(op: Op, rand: () => number = Math.random) {
  const [fast, slow] = BOT_PACE[op];
  return (fast + rand() * (slow - fast)) * 1000;
}

/** On a newcomer's first match the bot stays behind, unless they have stopped answering. */
export const botHolds = (first: boolean, botScore: number, humanScore: number, idleMs: number) =>
  first && idleMs < BOT_PATIENCE_MS && botScore + 1 >= humanScore;
