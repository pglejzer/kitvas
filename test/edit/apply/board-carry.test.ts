// Every element can be carried out (plan 31, FX4), through whole requests: an element goes from a
// section into a thing with what it reads, the copy of a list row leaves its array and comes back
// to it with Put back, and every undo gives every file back byte for byte.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createDraft, parseBoard, thingFiles } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { sectionScss } from '../../../src/edit/app/structure/section-files.ts';
import {
  type ApplyEditsDeps,
  applyEdits,
  type EditOp,
  readStructure,
} from '../../../src/edit/index.ts';
import { PLUGIN_ROOT, type Thing } from '../../../src/shared/index.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import {
  NOW,
  readVersionFiles,
  tempDrafts,
  writeVersionFiles,
} from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';
import {
  ACCOUNT_ITEMS,
  FEATURE,
  MENU,
  NAV,
  NAV_FILE,
  NAV_LINK,
  PRICING,
  PRICING_FILE,
  PROPS_TYPE,
  TOPBAR,
  TOPBAR_FILE,
} from '../carry/sections.ts';

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

const BASE = { id: 'kitvas-ui', version: '1.3.0', hash: 'b'.repeat(64) };
const LATER = new Date('2026-11-28T09:00:00.000Z');
const BOARD = 'board/things.json';

const LAYOUT = [
  '# Layout: Accounts',
  '',
  '## topbar',
  'Purpose: Find an account.',
  'Components: Link, Search, Menu, Avatar, Text',
  '',
  '## nav',
  'Purpose: Go to a page.',
  'Components: Link',
  '',
  '## pricing',
  'Purpose: Show the plans.',
  'Components: Stack, Card, Heading, Text',
  '',
  '## notes',
  'Purpose: Say two things.',
  'Components: none',
  '',
  '## spaced',
  'Purpose: Say three things.',
  'Components: none',
  '',
  '## pair',
  'Purpose: Say two things apart.',
  'Components: none',
  '',
  '## terms',
  'Purpose: Point to the terms.',
  'Components: Text, Link',
  '',
  '## grid',
  'Purpose: Show the cells.',
  'Components: none',
  '',
  '## tools',
  'Purpose: Pick a range.',
  'Components: Text, Select, Badge',
  '',
].join('\n');

const NOTES_FILE = 'src/tsx/sections/Notes.tsx';
/** Two siblings of one tag: the second is `p.2` until the first leaves. */
const NOTES = [
  'export function Notes() {',
  '  return (',
  '    <section className="notes">',
  '      <p>First</p>',
  '      <p>Second</p>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const SPACED_FILE = 'src/tsx/sections/Spaced.tsx';
/** Three siblings a blank line apart, as makers often write them. */
const SPACED = [
  'export function Spaced() {',
  '  return (',
  '    <section className="spaced">',
  '      <p>First</p>',
  '',
  '      <p>Second</p>',
  '',
  '      <p>Third</p>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const PAIR_FILE = 'src/tsx/sections/Pair.tsx';
/** Two siblings a blank line apart: neither one's neighbours show the separator it had. */
const PAIR = [
  'export function Pair() {',
  '  return (',
  '    <section className="pair">',
  '      <p>First</p>',
  '',
  '      <p>Second</p>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const TERMS_FILE = 'src/tsx/sections/Terms.tsx';
/** A link after text, and one between two texts: the editor sees only the links. */
const TERMS = [
  "import { Link, Text } from '@kit';",
  '',
  'export function Terms() {',
  '  return (',
  '    <section className="terms">',
  '      <Text tone="muted">',
  '        Totals include tax. <Link href="/invoices">See all invoices</Link>',
  '      </Text>',
  '      <Text>',
  '        Read <Link href="/terms">the terms</Link> first.',
  '      </Text>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const GRID_FILE = 'src/tsx/sections/Grid.tsx';
const ITEMS = "const ITEMS = ['One', 'Two'];";
const CELLS = '  const cells = ITEMS.map((item) => <div key={item}>{item}</div>);';
/** A statement above the `return` holds JSX: its `div` is the file's first element. */
const GRID = [
  ITEMS,
  '',
  'export function Grid() {',
  CELLS,
  '  return (',
  '    <section className="grid">',
  '      <h2>Cells</h2>',
  '      <ul>{cells}</ul>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const TOOLS_FILE = 'src/tsx/sections/Tools.tsx';
/** A kit import in the order its maker wrote it, which is not the sorted one. */
const TOOLS = [
  "import { Text, Select, Badge } from '@kit';",
  '',
  'export function Tools() {',
  '  return (',
  '    <section className="tools">',
  '      <Text>Range</Text>',
  '      <Select label="Range" />',
  '      <Badge>New</Badge>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const SECTIONS: Record<string, string> = {
  'md/layout.md': LAYOUT,
  [TOPBAR_FILE]: TOPBAR,
  'src/scss/sections/topbar.scss': '.topbar {\n  display: flex;\n}\n',
  [NAV_FILE]: NAV,
  'src/scss/sections/nav.scss': '.nav {\n  display: flex;\n}\n',
  [PRICING_FILE]: PRICING,
  'src/scss/sections/pricing.scss': '.pricing {\n  display: grid;\n}\n',
  [NOTES_FILE]: NOTES,
  'src/scss/sections/notes.scss': '.notes {\n  display: grid;\n}\n',
  [SPACED_FILE]: SPACED,
  'src/scss/sections/spaced.scss': '.spaced {\n  display: grid;\n}\n',
  [PAIR_FILE]: PAIR,
  'src/scss/sections/pair.scss': '.pair {\n  display: grid;\n}\n',
  [TERMS_FILE]: TERMS,
  'src/scss/sections/terms.scss': '.terms {\n  display: grid;\n}\n',
  [GRID_FILE]: GRID,
  'src/scss/sections/grid.scss': '.grid {\n  display: grid;\n}\n',
  [TOOLS_FILE]: TOOLS,
  'src/scss/sections/tools.scss': '.tools {\n  display: grid;\n}\n',
  [BOARD]: `${JSON.stringify({ schemaVersion: 1, things: [] }, null, 2)}\n`,
};

/** The draft at v1 with its sections and an empty board; `thing` names the thing to come. */
function setup(thing: string) {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'accounts', title: 'Accounts', kit: BASE, now: NOW });
  writeVersionFiles(store, 'accounts', 1, SECTIONS);
  const { tsx, scss } = thingFiles(thing);
  const files = [...Object.keys(SECTIONS), tsx, scss];
  const deps: ApplyEditsDeps = {
    drafts: store,
    compiler,
    kits: builtinKits(),
    now: () => LATER,
    etag: etagOf,
    sectionScss: (slug, version, file) => sectionScss(store, slug, version, file),
  };
  let version = 1;
  /** One request at the version the editor shows; it must apply. */
  async function send(ops: EditOp[]) {
    const etags = Object.fromEntries(
      files.flatMap((file): [string, string][] => {
        const text = store.readText('accounts', `v${version}/${file}`);
        return text === undefined ? [] : [[file, etagOf(text)]];
      }),
    );
    const result = await applyEdits(deps, { slug: 'accounts', version, ops, etags });
    assert.ok(result.outcome === 'applied', JSON.stringify(result));
    version = result.version;
    return result;
  }
  const read = () => readVersionFiles(store, 'accounts', version, files);
  /** The editor's map of the draft as it is now. */
  const structure = () => readStructure(deps, 'accounts');
  return { send, read, tsx, structure };
}

const add = (name: string, home?: Thing['home']): EditOp => ({
  op: 'addThing',
  name,
  x: 40,
  y: 40,
  box: 320,
  card: 1280,
  ...(home === undefined ? {} : { home }),
});

/** `id` into the root of the thing `name`; `path`: its copy in the lists around it. */
const into = (id: string, name: string, path?: number[]): EditOp => ({
  op: 'moveElement',
  id,
  anchor: `board/${name}:div`,
  place: 'first',
  ...(path === undefined ? {} : { path }),
});

test('the menu goes into a thing with its const and its kit import, and back; every undo gives every file back', async () => {
  const { send, read, tsx } = setup('Menu1');
  const start = read();
  const out = await send([add('Menu1'), into('sections/Topbar:header/Menu', 'Menu1')]);
  const outside = read();
  assert.equal(
    outside[tsx],
    [
      "import { Menu } from '@kit';",
      '',
      ACCOUNT_ITEMS,
      '',
      'export function Menu1() {',
      `  return <div className="menu1"><header className="topbar">${MENU}</header></div>;`,
      '}',
      '',
    ].join('\n'),
  );
  // The section keeps the const its other elements may read.
  assert.ok(outside[TOPBAR_FILE]?.includes(ACCOUNT_ITEMS));
  assert.ok(outside[TOPBAR_FILE]?.includes("import { Avatar, Link, Search, Text } from '@kit';"));
  assert.ok(!outside[TOPBAR_FILE]?.includes('<Menu'));
  // Put back: the section has the const alike, so nothing but the menu comes back.
  const back = await send([
    {
      op: 'moveElement',
      id: 'board/Menu1:div/header/Menu',
      anchor: 'sections/Topbar:header/Search',
      place: 'after',
    },
    { op: 'removeThing', name: 'Menu1' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

test("a thing's home follows the ids the carry renamed: Put back finds the sibling it stood before", async () => {
  const { send, read } = setup('P1');
  const start = read();
  const first = 'sections/Notes:section/p';
  const out = await send([
    add('P1', { anchor: 'sections/Notes:section/p.2', place: 'before' }),
    into(first, 'P1'),
  ]);
  // The second paragraph is the section's only one now: its id is `p`, and the home says so,
  // with the line break and the indent the first took along (plan 31).
  const home = parseBoard(read()[BOARD]).things[0]?.home;
  assert.deepEqual(home, { anchor: first, place: 'before', gap: { after: '\n      ' } });
  assert.equal(out.renames['sections/Notes:section/p.2'], first);
  const outside = read();
  if (home === undefined) return;
  const back = await send([
    { op: 'moveElement', id: 'board/P1:div/section/p', ...home },
    { op: 'removeThing', name: 'P1' },
  ]);
  assert.deepEqual(read(), start);
  // Undo of Put back gives the board its home as the carry wrote it.
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

/** Each paragraph of the spaced section with the home the editor gives it (`homeOf`). */
const SPACED_HOMES: [string, NonNullable<Thing['home']>][] = [
  ['p', { anchor: 'sections/Spaced:section/p.2', place: 'before' }],
  ['p.2', { anchor: 'sections/Spaced:section/p', place: 'after' }],
  ['p.3', { anchor: 'sections/Spaced:section/p.2', place: 'after' }],
];

for (const [id, home] of SPACED_HOMES) {
  test(`a blank line apart: ${id} goes into a thing and back, byte for byte`, async () => {
    const { send, read } = setup('P1');
    const start = read();
    const out = await send([add('P1', home), into(`sections/Spaced:section/${id}`, 'P1')]);
    const outside = read();
    // It took one separator along: no two blank lines are left where it stood.
    assert.doesNotMatch(outside[SPACED_FILE] ?? '', /\n\n\n/);
    const kept = parseBoard(outside[BOARD]).things[0]?.home;
    assert.ok(kept !== undefined);
    const back = await send([
      { op: 'moveElement', id: 'board/P1:div/section/p', ...kept },
      { op: 'removeThing', name: 'P1' },
    ]);
    assert.deepEqual(read(), start);
    await send(back.inverse);
    assert.deepEqual(read(), outside);
    await send(out.inverse);
    assert.deepEqual(read(), start);
  });
}

type Home = NonNullable<Thing['home']>;

/** Each paragraph of the pair with the home the editor gives it, and the one the board keeps. */
const PAIR_HOMES: [string, Home, Home][] = [
  [
    'p',
    { anchor: 'sections/Pair:section/p.2', place: 'before' },
    { anchor: 'sections/Pair:section/p', place: 'before', gap: { after: '\n\n      ' } },
  ],
  [
    'p.2',
    { anchor: 'sections/Pair:section/p', place: 'after' },
    { anchor: 'sections/Pair:section/p', place: 'after', gap: { before: '\n\n      ' } },
  ],
];

for (const [id, home, kept] of PAIR_HOMES) {
  test(`two a blank line apart: ${id} keeps the gap it left with, and Put back gives it back`, async () => {
    const { send, read } = setup('P1');
    const start = read();
    const out = await send([add('P1', home), into(`sections/Pair:section/${id}`, 'P1')]);
    const outside = read();
    assert.deepEqual(parseBoard(outside[BOARD]).things[0]?.home, kept);
    // The answer carries the board as written, home and gap with it: the editor knows them at once.
    assert.ok(out.outcome === 'applied');
    assert.deepEqual(out.things, parseBoard(outside[BOARD]).things);
    const back = await send([
      { op: 'moveElement', id: 'board/P1:div/section/p', ...kept },
      { op: 'removeThing', name: 'P1' },
    ]);
    assert.ok(back.outcome === 'applied');
    assert.deepEqual(back.things, []);
    assert.deepEqual(read(), start);
    await send(back.inverse);
    assert.deepEqual(read(), outside);
    await send(out.inverse);
    assert.deepEqual(read(), start);
  });
}

test('a kit import in an order of its maker: the home keeps the names as they stood, and Put back writes the name there', async () => {
  const { send, read } = setup('Select1');
  const start = read();
  const home: Home = { anchor: 'sections/Tools:section/Text', place: 'after' };
  const out = await send([add('Select1', home), into('sections/Tools:section/Select', 'Select1')]);
  const outside = read();
  assert.ok(outside[TOOLS_FILE]?.startsWith("import { Text, Badge } from '@kit';"));
  const kept = parseBoard(outside[BOARD]).things[0]?.home;
  assert.ok(kept !== undefined);
  assert.deepEqual(kept.imported, ['Text', 'Select', 'Badge']);
  const back = await send([
    { op: 'moveElement', id: 'board/Select1:div/section/Select', ...kept },
    { op: 'removeThing', name: 'Select1' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

test('a link after text is last in its parent, as the board keeps it, and goes back into its line', async () => {
  const { send, read } = setup('Link1');
  const start = read();
  const text = 'sections/Terms:section/Text';
  // The editor sees no text: to it the link is its parent's first child.
  const out = await send([
    add('Link1', { anchor: text, place: 'first' }),
    into(`${text}/Link`, 'Link1'),
  ]);
  const outside = read();
  assert.ok(outside[TERMS_FILE]?.includes('        Totals include tax.\n      </Text>'));
  const home = parseBoard(outside[BOARD]).things[0]?.home;
  assert.deepEqual(home, { anchor: text, place: 'last', gap: { before: ' ' } });
  if (home === undefined) return;
  const back = await send([
    { op: 'moveElement', id: 'board/Link1:div/section/Text/Link', ...home },
    { op: 'removeThing', name: 'Link1' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

test('a link between two texts stood where no op can name: its thing keeps no home', async () => {
  const { send, read } = setup('Link1');
  const start = read();
  const text = 'sections/Terms:section/Text.2';
  const out = await send([
    add('Link1', { anchor: text, place: 'first' }),
    into(`${text}/Link`, 'Link1'),
  ]);
  assert.ok(read()[TERMS_FILE]?.includes('        Read first.\n'));
  const [thing] = parseBoard(read()[BOARD]).things;
  assert.equal(thing?.name, 'Link1');
  assert.equal(thing?.home, undefined);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

test('the search goes into a thing with its type imports, the Props type and its props, and back', async () => {
  const { send, read, tsx } = setup('Search1');
  const start = read();
  const out = await send([add('Search1'), into('sections/Topbar:header/Search', 'Search1')]);
  const outside = read();
  const text = outside[tsx] ?? '';
  for (const line of [
    "import type { ChangeEvent } from 'react';",
    "import type { Options } from '../options.ts';",
    "import type { SetShared, Shared } from '../shared.ts';",
    "import { Search } from '@kit';",
    PROPS_TYPE,
    'export function Search1({ shared, setShared }: Props) {',
  ]) {
    assert.ok(text.includes(`${line}\n`), `${line} in\n${text}`);
  }
  assert.ok(!outside[TOPBAR_FILE]?.includes('<Search'));
  // Put back: the section has every import, the type and the props alike already.
  const back = await send([
    {
      op: 'moveElement',
      id: 'board/Search1:div/header/Search',
      anchor: 'sections/Topbar:header/Link',
      place: 'after',
    },
    { op: 'removeThing', name: 'Search1' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

test("the owner's nav: Reports leaves its list for a thing and Put back brings it home, byte for byte", async () => {
  const { send, read, tsx } = setup('Link1');
  const start = read();
  const home = { anchor: 'sections/Nav:nav/ul/li', place: 'first' as const, path: [2] };
  const out = await send([add('Link1', home), into('sections/Nav:nav/ul/li/Link', 'Link1', [2])]);
  const outside = read();
  // Only the copy's entry left the list; the others and the template are as they were.
  assert.equal(outside[NAV_FILE], NAV.replace("\n  { label: 'Reports', href: '/reports' },", ''));
  assert.equal(
    outside[tsx],
    [
      "import { Link } from '@kit';",
      '',
      'export function Link1() {',
      "  const item = { label: 'Reports', href: '/reports' };",
      // It stands in its row and the list's parents; the row's key reads the item: no value came.
      `  return <div className="link1"><nav className="nav"><ul><li key={null}>${NAV_LINK}</li></ul></nav></div>;`,
      '}',
      '',
    ].join('\n'),
  );
  const held = 'board/Link1:div/nav/ul/li/Link';
  assert.ok(out.created.includes(held), JSON.stringify(out.created));
  assert.deepEqual(parseBoard(outside[BOARD]).things[0]?.home, home);
  assert.equal(parseBoard(outside[BOARD]).things[0]?.held, held);
  const back = await send([
    { op: 'moveElement', id: held, ...home },
    { op: 'removeThing', name: 'Link1' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

test('a feature of one plan leaves its list for a thing and comes back beside its row', async () => {
  const { send, read, tsx } = setup('Feature1');
  const start = read();
  const row = 'sections/Pricing:section/Stack/Card/ul/li';
  const home = { anchor: row, place: 'after' as const, path: [1, 1] };
  const out = await send([add('Feature1', home), into(row, 'Feature1', [1, 1])]);
  const outside = read();
  assert.ok(outside[PRICING_FILE]?.includes("features: ['Everything in Starter', 'Guests'] },"));
  assert.ok(
    outside[tsx]?.includes(
      `  const feature = 'Timeline';\n  return <div className="feature1"><section className="pricing"><Stack gap="12"><Card key={null}><ul>${FEATURE}</ul></Card></Stack></section></div>;`,
    ),
  );
  const back = await send([
    { op: 'moveElement', id: 'board/Feature1:div/section/Stack/Card/ul/li', ...home },
    { op: 'removeThing', name: 'Feature1' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

test('an element beside others in its row is a copy: its section stays as it was', async () => {
  const { send, read, tsx } = setup('Heading1');
  const start = read();
  const heading = 'sections/Pricing:section/Stack/Card/Heading';
  const out = await send([add('Heading1'), into(heading, 'Heading1', [1])]);
  assert.equal(read()[PRICING_FILE], PRICING);
  const plan = "{ name: 'Pro', features: ['Everything in Starter', 'Timeline', 'Guests'] }";
  assert.ok(read()[tsx]?.includes(`  const plan = ${plan};\n`));
  const held = 'board/Heading1:div/section/Stack/Card/Heading';
  assert.ok(out.created.includes(held), JSON.stringify(out.created));
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

test('a copy of the menu pasted into a thing brings its const; the section keeps the menu', async () => {
  const { send, read, tsx } = setup('Menu1');
  const start = read();
  const paste: EditOp = {
    op: 'insertElement',
    anchor: 'board/Menu1:div',
    place: 'first',
    source: MENU,
    from: TOPBAR_FILE,
  };
  const done = await send([add('Menu1'), paste]);
  assert.equal(read()[TOPBAR_FILE], TOPBAR);
  assert.ok(read()[tsx]?.startsWith(`import { Menu } from '@kit';\n\n${ACCOUNT_ITEMS}\n\n`));
  await send(done.inverse);
  assert.deepEqual(read(), start);
});

test("a list that reads a statement with JSX: the statement stands above the thing's return, the root is read as div.2, and Put back gives the section back", async () => {
  const { send, read, tsx, structure } = setup('Ul1');
  const start = read();
  const list = 'sections/Grid:section/ul';
  const out = await send([
    add('Ul1', { anchor: 'sections/Grid:section/h2', place: 'after' }),
    into(list, 'Ul1'),
  ]);
  const outside = read();
  assert.equal(
    outside[tsx],
    [
      ITEMS,
      '',
      'export function Ul1() {',
      CELLS,
      '  return <div className="ul1"><section className="grid"><ul>{cells}</ul></section></div>;',
      '}',
      '',
    ].join('\n'),
  );
  // The statement's `div` is the file's first element: the root the thing returns is the second.
  const { elements } = await structure();
  const root = elements.find((one) => one.file === tsx && one.returned)?.id;
  assert.equal(root, 'board/Ul1:div.2');
  const shell = elements.filter((one) => one.parent === root).map((one) => one.id);
  assert.deepEqual(shell, ['board/Ul1:div.2/section']);
  const held = 'board/Ul1:div.2/section/ul';
  assert.equal(out.renames[list], held);
  const [thing] = parseBoard(outside[BOARD]).things;
  assert.equal(thing?.held, held);
  // Put back as the page sends it: the held element to the home the board keeps.
  const home = thing?.home;
  assert.ok(home !== undefined);
  const back = await send([
    { op: 'moveElement', id: held, ...home },
    { op: 'removeThing', name: 'Ul1' },
  ]);
  // The section kept the statement: its file is as before the carry, and the thing is gone.
  assert.equal(read()[GRID_FILE], GRID);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

// ---- Stats whose cards draw helpers of their file, styled by rules nested in the root rule ----

const STATS_FILE = 'src/tsx/sections/Stats.tsx';
const STATS_SCSS = 'src/scss/sections/stats.scss';

/** A grid of cards that each draw a trend (an `svg` root) and a delta (a `div` root). */
const STATS = [
  "import { Badge, Card, Grid, Text } from '@kit';",
  '',
  'type Change = { word: string; text: string };',
  '',
  'const CARDS = [',
  "  { label: 'Visits', change: { word: 'Up', text: '4%' }, points: '0,8 5,4 10,6' },",
  "  { label: 'Orders', change: { word: 'Down', text: '2%' }, points: '0,2 5,6 10,3' },",
  '];',
  '',
  'function Trend({ points }: { points: string }) {',
  '  return (',
  '    <svg className="stats__trend" viewBox="0 0 10 10">',
  '      <polygon className="stats__area" points={points} />',
  '      <polyline className="stats__line" points={points} />',
  '    </svg>',
  '  );',
  '}',
  '',
  'function Delta({ change }: { change: Change }) {',
  '  return (',
  '    <div className="stats__delta">',
  '      <Badge>{change.text}</Badge>',
  '      <span className="stats__sr">{change.word}</span>',
  '    </div>',
  '  );',
  '}',
  '',
  'export function Stats() {',
  '  return (',
  '    <section className="stats">',
  '      <p className="stats__sr">Key numbers</p>',
  '      <Grid className="stats__grid">',
  '        {CARDS.map((card) => (',
  '          <Card key={card.label} className="stats__card">',
  '            <Text>{card.label}</Text>',
  '            <Delta change={card.change} />',
  '            <Trend points={card.points} />',
  '          </Card>',
  '        ))}',
  '      </Grid>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

/** The rules of the grid and its helpers, nested in `.stats` as its sheet indents them. */
const STATS_RULES = [
  '  .stats__grid {',
  '    grid-template-columns: repeat(2, minmax(0, 1fr));',
  '  }',
  '',
  '  .stats__card {',
  '    padding: var(--kit-space-12);',
  '  }',
  '',
  '  .stats__trend {',
  '    width: 100%;',
  '    height: 40px;',
  '  }',
  '',
  '  .stats__area {',
  '    fill: var(--kit-color-accent-soft);',
  '  }',
  '',
  '  .stats__line {',
  '    fill: none;',
  '  }',
  '',
  '  .stats__delta {',
  '    display: flex;',
  '  }',
  '',
  '  .stats__sr {',
  '    position: absolute;',
  '    clip-path: inset(50%);',
  '  }',
].join('\n');

const STATS_DRAFT: Record<string, string> = {
  'md/layout.md': '# Layout: Stats\n\n## stats\nPurpose: Show numbers.\nComponents: Grid\n',
  [STATS_FILE]: STATS,
  [STATS_SCSS]: `.stats {\n  display: grid;\n\n${STATS_RULES}\n}\n`,
  [BOARD]: `${JSON.stringify({ schemaVersion: 1, things: [] }, null, 2)}\n`,
};

/** A draft with the stats alone, its board empty, and the thing `Grid1` to come. */
function statsDraft() {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'stats', title: 'Stats', kit: BASE, now: NOW });
  writeVersionFiles(store, 'stats', 1, STATS_DRAFT);
  const { tsx, scss } = thingFiles('Grid1');
  const files = [...Object.keys(STATS_DRAFT), tsx, scss];
  const deps: ApplyEditsDeps = {
    drafts: store,
    compiler,
    kits: builtinKits(),
    now: () => LATER,
    etag: etagOf,
    sectionScss: (slug, version, file) => sectionScss(store, slug, version, file),
  };
  let version = 1;
  /** One request at the version the editor shows; it must apply. */
  async function send(ops: EditOp[]) {
    const etags = Object.fromEntries(
      files.flatMap((file): [string, string][] => {
        const text = store.readText('stats', `v${version}/${file}`);
        return text === undefined ? [] : [[file, etagOf(text)]];
      }),
    );
    const result = await applyEdits(deps, { slug: 'stats', version, ops, etags });
    assert.ok(result.outcome === 'applied', JSON.stringify(result));
    version = result.version;
    return result;
  }
  const read = () => readVersionFiles(store, 'stats', version, files);
  return { send, read, tsx, scss };
}

test("a stats grid goes into a thing with its helpers above the thing's function and its nested rules, and back", async () => {
  const { send, read, tsx, scss } = statsDraft();
  const start = read();
  const out = await send([add('Grid1'), into('sections/Stats:section/Grid', 'Grid1')]);
  const outside = read();
  // `Delta`'s `div` stands above the thing's function, so the root the thing returns is `div.2`.
  const held = 'board/Grid1:div.2/section/Grid';
  assert.equal(out.renames['sections/Stats:section/Grid'], held);
  const text = outside[tsx] ?? '';
  const order = [
    'type Change',
    'const CARDS',
    'function Trend',
    'function Delta',
    'export function Grid1',
  ];
  const places = order.map((piece) => text.indexOf(piece));
  assert.ok(
    places.every((place, i) => place > (places[i - 1] ?? -1)),
    text,
  );
  // The grid stands in `.stats`: that rule comes whole, nested rules too; the section keeps it.
  assert.equal(outside[scss], `.grid1 {\n}\n\n${STATS_DRAFT[STATS_SCSS]}`);
  assert.equal(outside[STATS_SCSS], STATS_DRAFT[STATS_SCSS]);
  const back = await send([
    {
      op: 'moveElement',
      id: held,
      anchor: 'sections/Stats:section/p',
      place: 'after',
    },
    { op: 'removeThing', name: 'Grid1' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});
