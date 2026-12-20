import { useRef, useState } from 'react';
import { label } from './country.ts';

/** A game-style country menu. The native popover gives Escape and click-outside to close. */
export default function CountryPicker({ countries, value, onChange }: { countries: string[]; value: string; onChange: (code: string) => void }) {
  const menu = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const found = countries.filter(code => label(code).toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="country">
      <span>Choose a country</span>
      <button type="button" className="choose" popoverTarget="countries">{label(value)} <i aria-hidden="true">▼</i></button>
      <div id="countries" popover="auto" ref={menu} className="menu" onToggle={() => setQuery('')}>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search countries" aria-label="Search countries" />
        <div className="flags">
          {found.map(code => (
            <button type="button" key={code} aria-pressed={code === value} onClick={() => { onChange(code); menu.current?.hidePopover(); }}>
              {label(code)}
            </button>
          ))}
        </div>
        {!found.length && <p className="note">No country found.</p>}
      </div>
    </div>
  );
}
