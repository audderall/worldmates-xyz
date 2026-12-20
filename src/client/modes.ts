import type { Duration, Op } from '../shared.ts';

export const OP_INFO: Record<Op, { icon: string; name: string }> = {
  plusminus: { icon: '±', name: 'Plus / minus' },
  multiply: { icon: '×', name: 'Multiply' },
  linear: { icon: 'x', name: 'Linear equations' },
  quadratic: { icon: 'x²', name: 'Quadratic equations' },
};
export const TIME_NAMES: Record<Duration, string> = { 30: 'Blitz', 60: 'Marathon' };
