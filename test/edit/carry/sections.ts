// The sections the carry tests take elements out of (plan 31, FX4): the owner's top bar, whose
// search and menu read its props, its types and its data; his nav, whose links are the rows of a
// list; the plans of `test/edit/list/list-paths.test.ts`, a list inside a list; a hook's state
// and a const that reads a const; stats whose cards draw two helper components of their file; a
// row part a section draws by a `.map`, whose badge reads the row's props (a detached copy).

import assert from 'node:assert/strict';
import type { Span } from '../../../src/edit/index.ts';
import { kebab } from '../../../src/shared/index.ts';

/** The kit names these sections use; the kitvas UI kit has every one. */
export const KIT: ReadonlySet<string> = new Set(
  'Avatar Badge Button Card Heading Link Menu Search Stack Table Text'.split(' '),
);

export const PROPS_TYPE =
  'type Props = { state: string; options: Options; shared: Shared; setShared: SetShared };';

export const ACCOUNT_ITEMS = [
  'const ACCOUNT_ITEMS = [',
  "  { id: 'profile', label: 'Profile' },",
  '  { separator: true as const },',
  "  { id: 'sign-out', label: 'Sign out' },",
  '];',
].join('\n');

/** The search as the top bar writes it, from its `<` to its `/>`. */
export const SEARCH = [
  '<Search',
  '        label="Search accounts"',
  '        value={shared.query}',
  '        onChange={(event: ChangeEvent<HTMLInputElement>) =>',
  '          setShared({ query: event.target.value })',
  '        }',
  '      />',
].join('\n');

export const MENU = '<Menu label="Maya Chen" items={ACCOUNT_ITEMS} onSelect={() => {}} />';

export const TOPBAR_FILE = 'src/tsx/sections/Topbar.tsx';

/** The owner's top bar. */
export const TOPBAR = [
  "import type { ChangeEvent } from 'react';",
  "import { Avatar, Link, Menu, Search, Text } from '@kit';",
  "import type { Options } from '../options.ts';",
  "import type { SetShared, Shared } from '../shared.ts';",
  '',
  PROPS_TYPE,
  '',
  ACCOUNT_ITEMS,
  '',
  'export function Topbar({ shared, setShared }: Props) {',
  '  return (',
  '    <header className="topbar">',
  '      <Link href="/">Acme</Link>',
  `      ${SEARCH}`,
  `      ${MENU}`,
  '      <Avatar name="Maya Chen" />',
  '      <Text>Admin</Text>',
  '    </header>',
  '  );',
  '}',
  '',
].join('\n');

export const NAV_LINK = '<Link href={item.href}>{item.label}</Link>';
export const NAV_FILE = 'src/tsx/sections/Nav.tsx';

/** The owner's nav: each link is a row of `NAV_LINKS`. */
export const NAV = [
  "import { Link } from '@kit';",
  '',
  'const NAV_LINKS = [',
  "  { label: 'Customers', href: '/customers' },",
  "  { label: 'Plans', href: '/plans' },",
  "  { label: 'Reports', href: '/reports' },",
  '];',
  '',
  'export function Nav() {',
  '  return (',
  '    <nav className="nav">',
  '      <ul>',
  `        {NAV_LINKS.map((item) => <li key={item.href}>${NAV_LINK}</li>)}`,
  '      </ul>',
  '    </nav>',
  '  );',
  '}',
  '',
].join('\n');

export const FEATURE = '<li key={feature}>{feature}</li>';
export const PRICING_FILE = 'src/tsx/sections/Pricing.tsx';

/** The plans: the features of each plan are a list inside its card. */
export const PRICING = [
  "import { Card, Heading, Stack, Text } from '@kit';",
  '',
  'const PLANS = [',
  "  { name: 'Starter', features: ['Up to 3 projects', 'Kanban and list views'] },",
  "  { name: 'Pro', features: ['Everything in Starter', 'Timeline', 'Guests'] },",
  "  { name: 'Business', features: ['Everything in Pro'] },",
  '];',
  '',
  'export function Pricing() {',
  '  return (',
  '    <section className="pricing">',
  '      <Stack gap="12">',
  '        <Text>Pick a plan</Text>',
  '        {PLANS.map((plan) => (',
  '          <Card key={plan.name}>',
  '            <Heading>{plan.name}</Heading>',
  '            <ul>',
  '              {plan.features.map((feature) => (',
  `                ${FEATURE}`,
  '              ))}',
  '            </ul>',
  '          </Card>',
  '        ))}',
  '      </Stack>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

export const OPEN_BUTTON = '<Button onClick={() => setOpen(!open)}>Details</Button>';

/** A panel whose button reads the state of a hook. */
export const PANEL = [
  "import { useState } from 'react';",
  "import { Button, Stack, Text } from '@kit';",
  '',
  'export function Panel() {',
  '  const [open, setOpen] = useState(false);',
  '  return (',
  '    <Stack>',
  `      ${OPEN_BUTTON}`,
  '      <Text>Always here</Text>',
  '    </Stack>',
  '  );',
  '}',
  '',
].join('\n');

export const TONES = "const TONES = { paid: 'good', due: 'warning' } as const;";
export const PAID = 'const PAID = TONES.paid;';
export const PAID_BADGE = '<Badge tone={PAID}>Paid</Badge>';

/** A badge that reads a const of the module that reads another. */
export const BILLING = [
  "import { Badge, Stack } from '@kit';",
  '',
  TONES,
  PAID,
  '',
  'export function Billing() {',
  '  return (',
  '    <Stack>',
  `      ${PAID_BADGE}`,
  '    </Stack>',
  '  );',
  '}',
  '',
].join('\n');

export const CHANGE_TYPE = 'type Change = { word: string; text: string };';

export const CARDS = [
  'const CARDS = [',
  "  { label: 'Visits', change: { word: 'Up', text: '4%' }, points: '0,8 5,4 10,6' },",
  "  { label: 'Orders', change: { word: 'Down', text: '2%' }, points: '0,2 5,6 10,3' },",
  '];',
].join('\n');

/** A helper whose root is an `svg`. */
export const TREND = [
  'function Trend({ points }: { points: string }) {',
  '  return (',
  '    <svg className="stats__trend" viewBox="0 0 10 10">',
  '      <polyline className="stats__line" points={points} />',
  '    </svg>',
  '  );',
  '}',
].join('\n');

/** A helper whose root is a `div`, as a thing's root is. */
export const DELTA = [
  'function Delta({ change }: { change: Change }) {',
  '  return (',
  '    <div className="stats__delta">',
  '      <Badge>{change.text}</Badge>',
  '      <span className="stats__sr">{change.word}</span>',
  '    </div>',
  '  );',
  '}',
].join('\n');

/** The grid of the stats, from its `<` to its `</Stack>`: each card draws both helpers. */
export const STATS_GRID = [
  '<Stack className="stats__grid">',
  '        {CARDS.map((card) => (',
  '          <Card key={card.label} className="stats__card">',
  '            <Text>{card.label}</Text>',
  '            <Delta change={card.change} />',
  '            <Trend points={card.points} />',
  '          </Card>',
  '        ))}',
  '      </Stack>',
].join('\n');

/** Stats whose cards draw the two helpers. */
export const STATS = [
  "import { Badge, Card, Stack, Text } from '@kit';",
  '',
  CHANGE_TYPE,
  '',
  CARDS,
  '',
  TREND,
  '',
  DELTA,
  '',
  'export function Stats() {',
  '  return (',
  '    <section className="stats">',
  '      <p className="stats__sr">Key numbers</p>',
  `      ${STATS_GRID}`,
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

export const ROW_FILE = 'src/tsx/sections/roster/Row.tsx';
export const ROW_ID = 'sections/roster/Row:li';
export const BADGE_ID = `${ROW_ID}/Badge`;
/** A badge of a row that reads the row's props and a statement of its body. */
export const ROW_BADGE = '<Badge label={member.name} size={p.dense ? 24 : 32} tone={TONE} />';
export const SEATS = '<Text>Seat {member.seat} of {p.total}</Text>';

/** A row a section draws once per member: a part, so its props come from where it is drawn. */
export const ROW = [
  "import { Badge, Text } from '@kit';",
  "import { personOf } from '../people.ts';",
  '',
  "const TONE = 'calm';",
  '',
  'export function Row(p: { c: string; dense: boolean; total: number }) {',
  '  const member = personOf(p.c);',
  '  return (',
  '    <li className="roster__row">',
  `      ${ROW_BADGE}`,
  `      ${SEATS}`,
  '    </li>',
  '  );',
  '}',
  '',
].join('\n');

export const ROSTER_FILE = 'src/tsx/sections/Roster.tsx';

/** The section that draws the rows. */
export const ROSTER = [
  "import { Row } from './roster/Row.tsx';",
  '',
  "const MEMBERS = ['nadia', 'omar'];",
  '',
  'export function Roster(_props: { state: string }) {',
  '  return (',
  '    <ul className="roster">',
  '      {MEMBERS.map((m) => (',
  '        <Row key={m} c={m} dense={false} total={12} />',
  '      ))}',
  '    </ul>',
  '  );',
  '}',
  '',
].join('\n');

/** The span of `element`, which `text` writes once. */
export function spanOf(text: string, element: string): Span {
  const start = text.indexOf(element);
  assert.ok(start >= 0 && text.indexOf(element, start + 1) < 0, `${element} is not there once`);
  return { start, end: start + element.length };
}

/** The exported components of `text`: the ones the draft draws with its own props. */
export const exportedIn = (text: string): string[] =>
  [...text.matchAll(/export function (\w+)/g)].map((one) => one[1] ?? '');

/** A thing `name` whose root holds `element`, as the engine writes one into an empty root. */
export const thingWith = (name: string, element: string): string =>
  `export function ${name}() {\n  return <div className="${kebab(name)}">${element}</div>;\n}\n`;
