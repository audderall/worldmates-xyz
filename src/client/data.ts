// Server data that never blocks the page: components draw at once and show a skeleton until it lands.
import { useEffect, useState } from 'react';
import { useRouteLoaderData } from 'react-router';
import type { Me, Stats } from '../shared.ts';
import { withSample } from './sample.ts';

// who was signed in last time, so the header is right before the server answers
const lastMe = (): Me | null | undefined => {
  try { return JSON.parse(localStorage.me); } catch { return undefined; }
};

export const whoami = async (): Promise<Me | null> => {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const me = (await res.json()) as Me | null;
      localStorage.me = JSON.stringify(me);
      return me;
    }
  } catch {}
  return lastMe() ?? null;
};

/** undefined = not known yet (first ever visit only). */
export function useMe() {
  const { me: request } = useRouteLoaderData<{ me: Promise<Me | null> }>('root')!;
  const [me, setMe] = useState(lastMe);
  useEffect(() => { request.then(setMe); }, [request]);
  return me;
}

let cache: Stats | undefined; // shown straight away when moving between pages

/** Refreshes every 15s. undefined until the first answer. */
export function useStats() {
  const [stats, setStats] = useState(cache);
  useEffect(() => {
    let gone = false;
    const refresh = async () => {
      try {
        const res = await fetch('/api/stats');
        if (!res.ok) return;
        cache = withSample(await res.json());
        if (!gone) setStats(cache);
      } catch {} // keep what we have; the next tick tries again
    };
    refresh();
    const timer = setInterval(refresh, 15_000);
    return () => { gone = true; clearInterval(timer); };
  }, []);
  return stats;
}
