// An element carried out of its page stands in its ancestors from its own function, through
// whole requests: the thing's file holds the ancestors' opening tags and the element alone, the
// board names the held element (`Thing.held`), the page's files are never touched by the
// skeleton, and Put back and every undo give every file back byte for byte.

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
import { thingWith } from '../carry/sections.ts';

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

const BASE = { id: 'kitvas-ui', version: '1.10.0', hash: 'b'.repeat(64) };
const LATER = new Date('2026-11-28T09:00:00.000Z');
const BOARD = 'board/things.json';

const RACK_FILE = 'src/tsx/sections/Rack.tsx';
/** A helper whose root gives its children a size; the part has a sibling. */
const RACK = [
  "import { Badge, Text } from '@kit';",
  "import { Shelf } from '../shelf.tsx';",
  '',
  'function Bay() {',
  '  return (',
  '    <Shelf size="small">',
  '      <Badge label="New" />',
  '      <Text>Spare</Text>',
  '    </Shelf>',
  '  );',
  '}',
  '',
  'export function Rack() {',
  '  return (',
  '    <section className="rack">',
  '      <Bay />',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const LEDGER_FILE = 'src/tsx/sections/Ledger.tsx';
/** A table and a drawing, each the root of a helper. */
const LEDGER = [
  'function Sheet() {',
  '  return (',
  '    <table className="ledger__table">',
  '      <tbody>',
  '        <tr><td>Rent</td></tr>',
  '        <tr><td>Food</td></tr>',
  '      </tbody>',
  '    </table>',
  '  );',
  '}',
  '',
  'function Mark() {',
  '  return (',
  '    <svg className="ledger__mark" viewBox="0 0 10 10">',
  '      <g fill="none">',
  '        <circle cx="5" cy="5" r="4" />',
  '        <path d="M2 5h6" />',
  '      </g>',
  '    </svg>',
  '  );',
  '}',
  '',
  'export function Ledger() {',
  '  return (',
  '    <section className="ledger">',
  '      <Mark />',
  '      <Sheet />',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const LEDGER_SCSS = 'src/scss/sections/ledger.scss';
const TABLE_RULE = [
  '.ledger__table {',
  '    border-collapse: collapse;',
  '',
  '    th, td {',
  '      padding: var(--kit-space-12);',
  '    }',
  '  }',
].join('\n');
const MARK_RULE = ['.ledger__mark {', '    width: 40px;', '  }'].join('\n');

const NOTICE_FILE = 'src/tsx/sections/Notice.tsx';
const FRESH = '<Badge label="Fresh" />';
/** A badge drawn only in one state: written as an expression's own JSX, it cannot move. */
const NOTICE = [
  "import { Badge, Text } from '@kit';",
  '',
  'export function Notice(p: { state: string }) {',
  '  return (',
  '    <section className="notice">',
  '      <Text>Updates</Text>',
  `      {p.state === 'new' && ${FRESH}}`,
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const CREW_FILE = 'src/tsx/sections/Crew.tsx';
/** A section whose root draws a list inside a list, over several lines, from a module const. */
const CREW_ROOT = [
  '<section className="crew">',
  '      <ul>',
  '        {GROUPS.map((group) => (',
  '          <li key={group.name}>',
  '            <ul>',
  '              {group.people.map((person) => (',
  '                <li key={person}>',
  '                  <Text>{person}</Text>',
  '                </li>',
  '              ))}',
  '            </ul>',
  '          </li>',
  '        ))}',
  '      </ul>',
  '    </section>',
].join('\n');
const CREW = [
  "import { Text } from '@kit';",
  '',
  "const GROUPS = [{ name: 'Billing', people: ['Ana Ruiz', 'Tom Hale'] }];",
  '',
  'export function Crew() {',
  '  return (',
  `    ${CREW_ROOT}`,
  '  );',
  '}',
  '',
].join('\n');

const ROLL_FILE = 'src/tsx/sections/Roll.tsx';
/** The root of a helper, which reads its own prop over several lines: that prop stays a place. */
const NAMES_ROOT = [
  '<ul className="roll__names">',
  '      {p.items.map((item) => (',
  '        <li key={item}>',
  '          <Text>{item}</Text>',
  '        </li>',
  '      ))}',
  '    </ul>',
].join('\n');
const ROLL = [
  "import { Text } from '@kit';",
  '',
  'function Names(p: { items: string[] }) {',
  '  return (',
  `    ${NAMES_ROOT}`,
  '  );',
  '}',
  '',
  'export function Roll() {',
  '  return (',
  '    <section className="roll">',
  "      <Names items={['Ana Ruiz', 'Tom Hale']} />",
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const STOCK_FILE = 'src/tsx/sections/Stock.tsx';
/** A list of 800 rows: its code is longer than the source an op may carry. */
const STOCK_ROWS = Array.from(
  { length: 800 },
  (_, at) => `        <li className="stock__row">Row ${at + 1}</li>`,
).join('\n');
const STOCK = [
  'export function Stock() {',
  '  return (',
  '    <section className="stock">',
  '      <ul className="stock__rows">',
  STOCK_ROWS,
  '      </ul>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const FILES: Record<string, string> = {
  'md/layout.md': [
    '# Layout: Store',
    '',
    '## rack',
    'Purpose: Show the shelf.',
    'Components: Badge, Text',
    '',
    '## ledger',
    'Purpose: Show the costs.',
    'Components: none',
    '',
    '## notice',
    'Purpose: Say what is new.',
    'Components: Badge, Text',
    '',
    '## crew',
    'Purpose: Say who works here.',
    'Components: Text',
    '',
    '## roll',
    'Purpose: Name who is on call.',
    'Components: Text',
    '',
    '## stock',
    'Purpose: List what is in stock.',
    'Components: none',
    '',
  ].join('\n'),
  [STOCK_FILE]: STOCK,
  'src/scss/sections/stock.scss': '.stock {\n  display: grid;\n}\n',
  [RACK_FILE]: RACK,
  'src/scss/sections/rack.scss': '.rack {\n  display: grid;\n}\n',
  [LEDGER_FILE]: LEDGER,
  [LEDGER_SCSS]: `.ledger {\n  display: grid;\n\n  ${TABLE_RULE}\n\n  ${MARK_RULE}\n}\n`,
  [NOTICE_FILE]: NOTICE,
  'src/scss/sections/notice.scss': '.notice {\n  display: grid;\n}\n',
  [CREW_FILE]: CREW,
  'src/scss/sections/crew.scss': '.crew {\n  display: grid;\n}\n',
  [ROLL_FILE]: ROLL,
  'src/scss/sections/roll.scss': '.roll {\n  display: grid;\n}\n',
  [BOARD]: `${JSON.stringify({ schemaVersion: 1, things: [] }, null, 2)}\n`,
};

/** The draft at v1 with an empty board; `thing` names the thing to come. */
function setup(thing: string) {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'store', title: 'Store', kit: BASE, now: NOW });
  writeVersionFiles(store, 'store', 1, FILES);
  const { tsx, scss } = thingFiles(thing);
  const files = [...Object.keys(FILES), tsx, scss];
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
        const text = store.readText('store', `v${version}/${file}`);
        return text === undefined ? [] : [[file, etagOf(text)]];
      }),
    );
    const result = await applyEdits(deps, { slug: 'store', version, ops, etags });
    assert.ok(result.outcome === 'applied', JSON.stringify(result));
    version = result.version;
    return result;
  }
  const read = () => readVersionFiles(store, 'store', version, files);
  return { send, read, tsx, scss };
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

const into = (id: string, name: string): EditOp => ({
  op: 'moveElement',
  id,
  anchor: `board/${name}:div`,
  place: 'first',
});

/** The one thing of the board as written. */
const thingOn = (files: { [file: string]: string | undefined }): Thing | undefined =>
  parseBoard(files[BOARD]).things[0];

test('a part given its size by its parent goes out inside that parent alone; the page keeps the rest, and Put back and undo give every file back', async () => {
  const { send, read, tsx } = setup('Badge1');
  const start = read();
  const part = 'sections/Rack:Shelf/Badge';
  const out = await send([
    add('Badge1', { anchor: 'sections/Rack:Shelf/Text', place: 'before' }),
    into(part, 'Badge1'),
  ]);
  const outside = read();
  const text = outside[tsx] ?? '';
  assert.ok(
    text.endsWith(thingWith('Badge1', '<Shelf size="small"><Badge label="New" /></Shelf>')),
    text,
  );
  // The parent comes with what it reads, as any carried element does.
  assert.ok(text.includes("import { Shelf } from '../shelf.tsx';\n"), text);
  assert.ok(text.includes("import { Badge } from '@kit';\n"), text);
  assert.ok(!text.includes('Spare'), text);
  // Only the part left the page: its parent and its sibling stay as written.
  assert.equal(
    outside[RACK_FILE],
    RACK.replace('      <Badge label="New" />\n', () => '').replace(
      "import { Badge, Text } from '@kit';",
      () => "import { Text } from '@kit';",
    ),
  );
  const held = 'board/Badge1:div/Shelf/Badge';
  const thing = thingOn(outside);
  assert.equal(thing?.held, held);
  assert.equal(out.renames[part], held);
  // Put back as the page sends it: the held element home, and the thing goes.
  const home = thing?.home;
  assert.ok(home !== undefined);
  const back = await send([
    { op: 'moveElement', id: held, ...home },
    { op: 'removeThing', name: 'Badge1' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

/** A part of a table and a shape of a drawing: the element, its home, its skeleton and its rule. */
const BOUND: {
  name: string;
  id: string;
  home: NonNullable<Thing['home']>;
  stood: string;
  held: string;
  rule: string;
}[] = [
  {
    name: 'Tr1',
    id: 'sections/Ledger:table/tbody/tr',
    home: { anchor: 'sections/Ledger:table/tbody/tr.2', place: 'before' },
    stood: '<table className="ledger__table"><tbody><tr><td>Rent</td></tr></tbody></table>',
    held: 'board/Tr1:div/table/tbody/tr',
    rule: TABLE_RULE,
  },
  {
    name: 'Circle1',
    id: 'sections/Ledger:svg/g/circle',
    home: { anchor: 'sections/Ledger:svg/g/path', place: 'before' },
    stood:
      '<svg className="ledger__mark" viewBox="0 0 10 10"><g fill="none"><circle cx="5" cy="5" r="4" /></g></svg>',
    held: 'board/Circle1:div/svg/g/circle',
    rule: MARK_RULE,
  },
];

for (const one of BOUND) {
  test(`${one.id} goes out inside its table or drawing by the same rule, with the rules of their classes, and back`, async () => {
    const { send, read, tsx, scss } = setup(one.name);
    const start = read();
    const out = await send([add(one.name, one.home), into(one.id, one.name)]);
    const outside = read();
    assert.equal(outside[tsx], thingWith(one.name, one.stood));
    // The ancestor's class rule, with what is nested in it, comes into the thing's root rule;
    // the page's sheet keeps every rule.
    const root = one.name.toLowerCase();
    assert.equal(outside[scss], `.${root} {\n  ${one.rule}\n}\n`);
    assert.equal(outside[LEDGER_SCSS], FILES[LEDGER_SCSS]);
    const thing = thingOn(outside);
    assert.equal(thing?.held, one.held);
    const home = thing?.home;
    assert.ok(home !== undefined);
    const back = await send([
      { op: 'moveElement', id: one.held, ...home },
      { op: 'removeThing', name: one.name },
    ]);
    assert.deepEqual(read(), start);
    await send(back.inverse);
    assert.deepEqual(read(), outside);
    await send(out.inverse);
    assert.deepEqual(read(), start);
  });
}

/** A plain copy of `id` into the thing `name`, named by its id as the page sends it. */
const copyInto = (id: string, name: string): EditOp => ({
  op: 'insertElement',
  anchor: `board/${name}:div`,
  place: 'first',
  of: id,
});

// Failed while a plain copy named no original: it went alone, a row with no table, a shape with
// no drawing.
for (const one of BOUND) {
  test(`a plain copy of ${one.id} stands in its table or drawing as a move does, and the page keeps its files`, async () => {
    const { send, read, tsx, scss } = setup(one.name);
    const start = read();
    const out = await send([add(one.name), copyInto(one.id, one.name)]);
    const outside = read();
    assert.equal(outside[tsx], thingWith(one.name, one.stood));
    assert.equal(outside[scss], `.${one.name.toLowerCase()} {\n  ${one.rule}\n}\n`);
    assert.equal(outside[LEDGER_FILE], LEDGER);
    assert.equal(outside[LEDGER_SCSS], FILES[LEDGER_SCSS]);
    const thing = thingOn(outside);
    assert.equal(thing?.held, one.held);
    assert.equal(thing?.origin, undefined);
    await send(out.inverse);
    assert.deepEqual(read(), start);
  });
}

test('a plain copy of the root of its function goes alone', async () => {
  const { send, read, tsx } = setup('Table1');
  await send([add('Table1'), copyInto('sections/Ledger:table', 'Table1')]);
  const outside = read();
  const text = (outside[tsx] ?? '').replace(/\n\s*/g, () => '');
  assert.ok(text.includes('<div className="table1"><table className="ledger__table">'), text);
  assert.ok(!text.includes('<section'), text);
  assert.equal(thingOn(outside)?.held, undefined);
  assert.equal(outside[LEDGER_FILE], LEDGER);
});

// Failed while a copy carried its element's code, at most 20 000 characters: a longer element
// could not be copied at all.
test('a copy of an element longer than an op may carry is read by the server, whole, and undo gives every file back', async () => {
  assert.ok(STOCK_ROWS.length > 20_000);
  const { send, read, tsx } = setup('Ul2');
  const start = read();
  const out = await send([add('Ul2'), copyInto('sections/Stock:section/ul', 'Ul2')]);
  const outside = read();
  const text = outside[tsx] ?? '';
  assert.ok(text.includes('<section className="stock"><ul className="stock__rows">'), text);
  assert.ok(text.includes('<li className="stock__row">Row 1</li>'), text.slice(0, 400));
  assert.ok(text.includes('<li className="stock__row">Row 800</li>'), text.slice(-400));
  assert.equal(thingOn(outside)?.held, 'board/Ul2:div/section/ul');
  assert.equal(outside[STOCK_FILE], STOCK);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

// Failed while a detached copy with no literal kept no origin, so Put back could not find it.
test('a copy of an element that cannot move keeps its origin with no literal, stands in its parent, and Put back by origin gives the files back', async () => {
  const { send, read, tsx } = setup('Badge2');
  const start = read();
  const of = 'sections/Notice:section/Badge';
  const copy: EditOp = {
    op: 'insertElement',
    anchor: 'board/Badge2:div',
    place: 'first',
    of,
    detached: { reads: [] },
  };
  const out = await send([add('Badge2'), copy]);
  const outside = read();
  assert.equal(outside[NOTICE_FILE], NOTICE);
  const text = outside[tsx] ?? '';
  assert.ok(text.includes(`<section className="notice">${FRESH}</section>`), text);
  assert.ok(!text.includes('Updates'), text);
  const thing = thingOn(outside);
  assert.deepEqual(thing?.origin, { id: of, reads: [] });
  const held = 'board/Badge2:div/section/Badge';
  assert.equal(thing?.held, held);
  assert.ok(out.created.includes(held), JSON.stringify(out.created));
  const back = await send([
    { op: 'replaceElement', id: of, source: FRESH, restore: [] },
    { op: 'removeThing', name: 'Badge2' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

// Failed while Put back gave a record back before the copy moved to the original's depth: the
// lines of a record over several lines stood two columns deeper.
test("a helper's root copied out, whose list of its prop spans lines, comes back by origin byte for byte", async () => {
  const { send, read } = setup('Ul1');
  const start = read();
  const of = 'sections/Roll:ul';
  const copy: EditOp = {
    op: 'insertElement',
    anchor: 'board/Ul1:div',
    place: 'first',
    of,
    detached: { reads: [] },
  };
  await send([add('Ul1'), copy]);
  const outside = read();
  const thing = thingOn(outside);
  const record = thing?.origin?.reads.find((one) => one.expression.includes('\n'));
  assert.ok(record !== undefined, JSON.stringify(thing?.origin));
  // Put back as the page sends it: the copy as the thing holds it, by its id, over its origin.
  await send([
    { op: 'replaceElement', id: of, of: 'board/Ul1:div/ul', restore: thing?.origin?.reads ?? [] },
    { op: 'removeThing', name: 'Ul1' },
  ]);
  assert.deepEqual(read(), start);
});

/** `text` without the line breaks and the indentation after them. */
const unbroken = (text: string) => text.replace(/\n\s*/g, () => '');

// Failed while a name a callback inside the copy binds was taken for a place: the copy drew
// `{null}` for its lists and kept a record of each.
test('a fixed root holding a list in a list goes out as a copy with every list whole, and Put back gives the files back', async () => {
  const { send, read, tsx } = setup('Section1');
  const start = read();
  const of = 'sections/Crew:section';
  const copy: EditOp = {
    op: 'insertElement',
    anchor: 'board/Section1:div',
    place: 'first',
    of,
    detached: { reads: [] },
  };
  const out = await send([add('Section1'), copy]);
  const outside = read();
  assert.equal(outside[CREW_FILE], CREW);
  const text = outside[tsx] ?? '';
  assert.ok(text.includes(`${CREW.split('\n')[2]}\n`), text);
  assert.ok(unbroken(text).includes(unbroken(CREW_ROOT)), text);
  assert.ok(!text.includes('{null}'), text);
  const thing = thingOn(outside);
  assert.deepEqual(thing?.origin, { id: of, reads: [] });
  const source = text.slice(text.indexOf('<section'), text.lastIndexOf('</section>') + 10);
  const back = await send([
    { op: 'replaceElement', id: of, source, restore: [] },
    { op: 'removeThing', name: 'Section1' },
  ]);
  assert.deepEqual(read(), start);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
  await send(out.inverse);
  assert.deepEqual(read(), start);
});
