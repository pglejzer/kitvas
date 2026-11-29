// Every element can be carried out (plan 31, FX4), through whole requests: an element goes from a
// section into a thing with what it reads, the copy of a list row leaves its array and comes back
// to it with Put back, and every undo gives every file back byte for byte.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createDraft, parseBoard, thingFiles } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { sectionScss } from '../../../src/edit/app/structure/section-files.ts';
import { type ApplyEditsDeps, applyEdits, type EditOp } from '../../../src/edit/index.ts';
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

const BASE = { id: 'kitvas-ui', version: '1.1.0', hash: 'b'.repeat(64) };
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
  [BOARD]: `${JSON.stringify({ schemaVersion: 1, things: [] }, null, 2)}\n`,
};

/** The draft at v1 with its three sections and an empty board; `thing` names the thing to come. */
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
  return { send, read, tsx };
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
      `  return <div className="menu1">${MENU}</div>;`,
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
      id: 'board/Menu1:div/Menu',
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
  // The second paragraph is the section's only one now: its id is `p`, and the home says so.
  const home = parseBoard(read()[BOARD]).things[0]?.home;
  assert.deepEqual(home, { anchor: first, place: 'before' });
  assert.equal(out.renames['sections/Notes:section/p.2'], first);
  const outside = read();
  if (home === undefined) return;
  const back = await send([
    { op: 'moveElement', id: 'board/P1:div/p', ...home },
    { op: 'removeThing', name: 'P1' },
  ]);
  assert.deepEqual(read(), start);
  // Undo of Put back gives the board its home as the carry wrote it.
  await send(back.inverse);
  assert.deepEqual(read(), outside);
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
      id: 'board/Search1:div/Search',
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
      `  return <div className="link1">${NAV_LINK}</div>;`,
      '}',
      '',
    ].join('\n'),
  );
  assert.ok(out.created.includes('board/Link1:div/Link'), JSON.stringify(out.created));
  assert.deepEqual(parseBoard(outside[BOARD]).things[0]?.home, home);
  const back = await send([
    { op: 'moveElement', id: 'board/Link1:div/Link', ...home },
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
      `  const feature = 'Timeline';\n  return <div className="feature1">${FEATURE}</div>;`,
    ),
  );
  const back = await send([
    { op: 'moveElement', id: 'board/Feature1:div/li', ...home },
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
  assert.ok(out.created.includes('board/Heading1:div/Heading'), JSON.stringify(out.created));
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
