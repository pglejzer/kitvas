// What a subtree needs where it lands (plan 31, FX4): `readNeeds` finds where its file binds each
// name the subtree reads, and each name what that brings reads in turn.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Needs, type Piece, readNeeds } from '../../../src/edit/domain/carry/reads.ts';
import {
  ACCOUNT_ITEMS,
  BILLING,
  exportedIn,
  FEATURE,
  KIT,
  MENU,
  NAV,
  NAV_LINK,
  OPEN_BUTTON,
  PAID,
  PAID_BADGE,
  PANEL,
  PRICING,
  PROPS_TYPE,
  SEARCH,
  spanOf,
  TONES,
  TOPBAR,
} from './sections.ts';

const texts = (pieces: readonly Piece[]): string[] => pieces.map((piece) => piece.text);

/** What `element` of `text` needs, read with the copy's `path`; it fails on a refusal. */
function needsOf(text: string, element: string, path?: number[]): Needs {
  const drawnWith = exportedIn(text);
  const needs = readNeeds({ text, span: spanOf(text, element), path, kitNames: KIT, drawnWith });
  if ('refused' in needs) assert.fail(`refused: ${needs.refused}`);
  return needs;
}

function refusalOf(
  text: string,
  element: string,
  path?: number[],
  drawnWith: readonly string[] = exportedIn(text),
): string {
  const span = spanOf(text, element);
  const needs = readNeeds({ text, span, path, kitNames: KIT, drawnWith });
  return 'refused' in needs ? needs.refused : 'none';
}

test('the menu takes the module const it reads; its kit name follows use', () => {
  const needs = needsOf(TOPBAR, MENU);
  assert.equal(needs.mode, 'move');
  assert.deepEqual(needs.kit, ['Menu']);
  assert.deepEqual(texts(needs.module), [ACCOUNT_ITEMS]);
  assert.deepEqual([needs.imports, needs.body, needs.props, needs.row], [[], [], null, null]);
});

test('the search takes its type imports, the Props type and the props it reads', () => {
  const needs = needsOf(TOPBAR, SEARCH);
  assert.deepEqual(needs.kit, ['Search']);
  assert.deepEqual(needs.imports, [
    { source: 'react', imported: 'ChangeEvent', local: 'ChangeEvent', type: true },
    { source: '../options.ts', imported: 'Options', local: 'Options', type: true },
    { source: '../shared.ts', imported: 'Shared', local: 'Shared', type: true },
    { source: '../shared.ts', imported: 'SetShared', local: 'SetShared', type: true },
  ]);
  assert.deepEqual(texts(needs.module), [PROPS_TYPE]);
  assert.deepEqual(needs.props, {
    kind: 'fields',
    entries: [
      { name: 'shared', text: 'shared' },
      { name: 'setShared', text: 'setShared' },
    ],
    type: 'Props',
  });
});

test('a type of the file comes beside an import that marks one of its names as a type', () => {
  const field = "type Field = 'from' | 'to';";
  const missing = "const missing: Field[] = ['from'];";
  const text = [
    "import { Badge } from '@kit';",
    "import { start, type Booking as Form } from './data.ts';",
    '',
    field,
    '',
    missing,
    '',
    'export function Parcel() {',
    '  const form: Form = start;',
    '  return (',
    '    <section>',
    '      <Badge label={missing[0]} name={form.name} />',
    '    </section>',
    '  );',
    '}',
    '',
  ].join('\n');
  const needs = needsOf(text, '<Badge label={missing[0]} name={form.name} />');
  assert.deepEqual(texts(needs.module), [field, missing]);
  assert.deepEqual(needs.imports, [
    { source: './data.ts', imported: 'Booking', local: 'Form', type: true },
    { source: './data.ts', imported: 'start', local: 'start', type: false },
  ]);
});

test("a hook's state comes with its statement, and the hook with its import", () => {
  const needs = needsOf(PANEL, OPEN_BUTTON);
  assert.deepEqual(texts(needs.body), ['const [open, setOpen] = useState(false);']);
  assert.deepEqual(needs.imports, [
    { source: 'react', imported: 'useState', local: 'useState', type: false },
  ]);
  assert.deepEqual(needs.kit, ['Button']);
});

test('a const that reads a const brings both, in the order of the file', () => {
  assert.deepEqual(texts(needsOf(BILLING, PAID_BADGE).module), [TONES, PAID]);
});

test("a row of a literal list, with its copy's path, leaves as its entry: the item comes as the entry", () => {
  const needs = needsOf(NAV, NAV_LINK, [2]);
  assert.equal(needs.mode, 'row');
  assert.equal(needs.row?.item, 2);
  assert.equal(needs.row?.array.items.length, 3);
  assert.deepEqual(texts(needs.body), ["const item = { label: 'Reports', href: '/reports' };"]);
  assert.deepEqual(needs.kit, ['Link']);
  // The list's own name stays where it is.
  assert.deepEqual(needs.module, []);
  const row = `<li key={item.href}>${NAV_LINK}</li>`;
  assert.equal(needsOf(NAV, row, [0]).mode, 'row');
});

test('a destructured item comes as its pattern, an index as its number', () => {
  const text = NAV.replace(
    `(item) => <li key={item.href}>${NAV_LINK}</li>`,
    '({ label, href }, at) => <li key={href}><Link href={href}>{label}</Link><b>{at}</b></li>',
  );
  const needs = needsOf(text, '<Link href={href}>{label}</Link>', [1]);
  assert.deepEqual(texts(needs.body), [
    "const { label, href } = { label: 'Plans', href: '/plans' };",
  ]);
  const index = needsOf(text, '<b>{at}</b>', [1]);
  assert.deepEqual(texts(index.body), ['const at = 1;']);
});

test('in a list inside a list the inner copy brings its own item, and the outer one when read', () => {
  const feature = needsOf(PRICING, FEATURE, [1, 1]);
  assert.equal(feature.mode, 'row');
  assert.equal(feature.row?.item, 1);
  assert.deepEqual(texts(feature.body), ["const feature = 'Timeline';"]);
  const both = PRICING.replace(FEATURE, '<li key={feature}>{plan.name}: {feature}</li>');
  const read = needsOf(both, '<li key={feature}>{plan.name}: {feature}</li>', [2, 0]);
  assert.deepEqual(texts(read.body), [
    "const plan = { name: 'Business', features: ['Everything in Pro'] };",
    "const feature = 'Everything in Pro';",
  ]);
});

test('an element beside others in its row is a copy: nothing leaves, the item still comes', () => {
  const needs = needsOf(PRICING, '<Heading>{plan.name}</Heading>', [1]);
  assert.equal(needs.mode, 'copy');
  assert.equal(needs.row, null);
  assert.deepEqual(texts(needs.body), [
    "const plan = { name: 'Pro', features: ['Everything in Starter', 'Timeline', 'Guests'] };",
  ]);
});

test('a row of a list that is no literal is a copy, its item read at its place', () => {
  const row = '<Text key={row.name}>{row.name}</Text>';
  const report = [
    "import { Text } from '@kit';",
    '',
    'type Row = { name: string };',
    'type Props = { rows: Row[] };',
    '',
    'export function Report({ rows }: Props) {',
    '  return (',
    '    <section className="report">',
    '      {rows.map((row) => (',
    `        ${row}`,
    '      ))}',
    '    </section>',
    '  );',
    '}',
    '',
  ].join('\n');
  const needs = needsOf(report, row, [2]);
  assert.equal(needs.mode, 'copy');
  assert.deepEqual(texts(needs.body), ['const row = rows[2];']);
  assert.deepEqual(texts(needs.module), [
    'type Row = { name: string };',
    'type Props = { rows: Row[] };',
  ]);
  assert.deepEqual(needs.props, {
    kind: 'fields',
    entries: [{ name: 'rows', text: 'rows' }],
    type: 'Props',
  });
});

test("a render prop's parameter, a list item without its path and a list's third parameter are scope", () => {
  const table = [
    "import { Table, Text } from '@kit';",
    '',
    'export function Report() {',
    '  return (',
    '    <section className="report">',
    '      <Table renderRow={(row) => <Text>{row.name}</Text>} />',
    '    </section>',
    '  );',
    '}',
    '',
  ].join('\n');
  assert.equal(refusalOf(table, '<Text>{row.name}</Text>', [0]), 'scope');
  assert.equal(refusalOf(NAV, NAV_LINK), 'scope');
  const all = '<Link href={item.href}>{all.length}</Link>';
  const third = NAV.replace('(item) =>', '(item, at, all) =>').replace(NAV_LINK, all);
  assert.equal(refusalOf(third, all, [0]), 'scope');
  // A copy the literal list does not have has no item to bring.
  assert.equal(refusalOf(NAV, NAV_LINK, [5]), 'list-item-gone');
});

test('a component of the file comes along; a prop of one is scope, as is a name that nothing binds', () => {
  const text = [
    "import { Stack, Text } from '@kit';",
    '',
    'function PriceTag() {',
    '  return <span>9 EUR</span>;',
    '}',
    '',
    'function Tag({ label }: { label: string }) {',
    '  return <Text>{label}</Text>;',
    '}',
    '',
    'export function Pricing() {',
    '  return (',
    '    <Stack>',
    '      <PriceTag />',
    '      <Missing />',
    '      <p>{missing}</p>',
    '      <p>{Math.round(window.innerWidth)}</p>',
    '    </Stack>',
    '  );',
    '}',
    '',
  ].join('\n');
  assert.deepEqual(texts(needsOf(text, '<PriceTag />').module), [
    'function PriceTag() {\n  return <span>9 EUR</span>;\n}',
  ]);
  // What a component of the file is given comes from where it is used, not from the draft.
  assert.equal(refusalOf(text, '<Text>{label}</Text>'), 'scope');
  assert.equal(refusalOf(text, '<Missing />'), 'unknown-component');
  assert.equal(refusalOf(text, '<p>{missing}</p>'), 'scope');
  // A global of Node or of a page is no name to bring.
  assert.deepEqual(needsOf(text, '<p>{Math.round(window.innerWidth)}</p>').module, []);
});

test('the props of an exported helper the draft does not draw are scope; its own component keeps them', () => {
  const text = [
    "import { Badge, Stack } from '@kit';",
    '',
    'export function Row({ c }: { c: { name: string } }) {',
    '  return <Badge name={c.name} />;',
    '}',
    '',
    'export function Roster({ title }: { title: string }) {',
    '  return (',
    '    <Stack>',
    '      <p>{title}</p>',
    '    </Stack>',
    '  );',
    '}',
    '',
  ].join('\n');
  const badge = '<Badge name={c.name} />';
  assert.equal(refusalOf(text, badge, undefined, ['Roster']), 'scope');
  assert.deepEqual(needsOf(text, '<p>{title}</p>').props, {
    kind: 'fields',
    entries: [{ name: 'title', text: 'title' }],
    type: '{ title: string }',
  });
  assert.equal(refusalOf(text, '<p>{title}</p>', undefined, ['Roster']), 'none');
  assert.equal(refusalOf(text, '<p>{title}</p>', undefined, ['Row']), 'scope');
});

test('a global of the browser is carried; a name no global has is scope', () => {
  const page = (read: string): string =>
    [
      'export function Pricing() {',
      '  return (',
      '    <section>',
      `      <p>{${read}}</p>`,
      '    </section>',
      '  );',
      '}',
      '',
    ].join('\n');
  for (const read of [
    'requestAnimationFrame',
    'matchMedia',
    'IntersectionObserver',
    'innerWidth',
  ]) {
    const element = `<p>{${read}}</p>`;
    assert.deepEqual(needsOf(page(read), element).module, [], read);
  }
  assert.equal(refusalOf(page('frobnicate'), '<p>{frobnicate}</p>'), 'scope');
});

// Failed while a function that says what it returns bound no parameter: the copy read `booking`,
// which nothing in its own file has.
test('a prop of a component is its own, whatever type the component says it returns', () => {
  for (const returns of ['', ': ReactNode', ': { a: ReactNode } | null', ': Drawn<{ a: 1 }>']) {
    const text = `export function Price({ booking }: { booking: Booking })${returns} {
  return <dl>{lines(booking).map((line) => <dt key={line.label}>{line.label}</dt>)}</dl>;
}
`;
    assert.equal(refusalOf(text, '<dt key={line.label}>', [0], []), 'scope', returns);
  }
});
