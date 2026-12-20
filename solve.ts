// Solves a question from its text, for the tests and the simulated players.
export function solve(text: string): number {
  const t = text.replaceAll('−', '-');
  const quadratic = t.match(/^x²(?: ([+-]) (\d*)x)?(?: ([+-]) (\d+))? = 0$/);
  if (quadratic) {
    const [, bSign, bSize, cSign, c] = quadratic;
    const b = bSign ? (bSign === '-' ? -1 : 1) * Number(bSize || 1) : 0;
    const k = cSign ? (cSign === '-' ? -1 : 1) * Number(c) : 0;
    return (-b + Math.sqrt(b * b - 4 * k)) / 2; // the larger root
  }
  const linear = t.match(/^(\d+)x ([+-]) (\d+) = (-?\d+)$/);
  if (linear) {
    const [, a, sign, b, total] = linear;
    return (Number(total) - (sign === '-' ? -1 : 1) * Number(b)) / Number(a);
  }
  const [a, op, b] = t.split(' ');
  return op === '+' ? +a + +b : op === '×' ? +a * +b : +a - +b;
}
