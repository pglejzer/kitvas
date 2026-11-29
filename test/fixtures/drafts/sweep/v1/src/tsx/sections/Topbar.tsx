import { Avatar, Link, Search } from '@kit';
import type { ChangeEvent } from 'react';
import type { SetShared, Shared } from '../shared.ts';

type Props = { state: string; shared: Shared; setShared: SetShared };

const NAV_LINKS = [
  { label: 'Invoices', href: '/invoices' },
  { label: 'Customers', href: '/customers' },
  { label: 'Reports', href: '/reports' },
];

export function Topbar({ shared, setShared }: Props) {
  return (
    <header className="topbar">
      <svg className="topbar__mark" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,3 21,20 3,20" />
      </svg>
      <nav className="topbar__nav" aria-label="Main">
        <ul className="topbar__links">
          <li className="topbar__link">
            <Link href="/">Overview</Link>
          </li>
          {NAV_LINKS.map((item) => (
            <li key={item.href} className="topbar__link">
              <Link href={item.href}>{item.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <Search
        label="Search invoices"
        placeholder="Search invoices"
        value={shared.query}
        onChange={(event: ChangeEvent<HTMLInputElement>) =>
          setShared({ query: event.target.value })
        }
      />
      <Avatar name="Ana Ruiz" />
    </header>
  );
}
