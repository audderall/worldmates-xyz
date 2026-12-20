const names = new Intl.DisplayNames(['en'], { type: 'region' });

// Cloudflare uses XX (unknown) and T1 (Tor), which have no flag
export function label(code: string, withName = true) {
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return withName ? '🌐 Unknown' : '🌐';
  const flag = String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0)));
  return withName ? `${flag} ${names.of(code)}` : flag;
}
