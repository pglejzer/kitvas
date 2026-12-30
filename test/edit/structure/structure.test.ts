import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createDraft, type DraftStore, entryTsx } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { inspectElement } from '../../../src/edit/app/inspect.ts';
import {
  drawnWithProps,
  readStructure,
  readSubtree,
  type StructureEntryView,
  type StructureView,
} from '../../../src/edit/app/structure/structure.ts';
import { hashOf } from '../../../src/edit/domain/ops.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import { NOW, tempDrafts } from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';

const BASE = { id: 'kitvas-ui', version: '1.10.0', hash: 'b'.repeat(64) };
const PRICING_FILE = 'src/tsx/sections/Pricing.tsx';
const HERO_FILE = 'src/tsx/sections/Hero.tsx';
const SCSS_FILE = 'src/scss/sections/pricing.scss';
const P = 'sections/Pricing:section';

const PRICING_TSX = [
  "import { Button, Card, Checkbox, Input, Stack, Text } from '@kit';",
  '',
  "const plans = [{ name: 'Free' }, { name: 'Pro' }];",
  '',
  'export function Pricing(_props: { state: string }) {',
  '  return (',
  '    <section className="pricing">',
  '      <Stack gap="12">',
  '        <Text tone="muted">Plans</Text>',
  '        {plans.map((plan) => (',
  '          <Card key={plan.name}>',
  '            <Text>{plan.name}</Text>',
  '          </Card>',
  '        ))}',
  '        <Input label="Email" />',
  '        <Checkbox label={<Text>Add a helmet</Text>} />',
  '        <p>',
  '          Billed <strong>monthly</strong>.',
  '        </p>',
  '        <Button>Buy</Button>',
  '      </Stack>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const HERO_TSX = [
  'export function Hero(_props: { state: string }) {',
  '  return <h1>Hello</h1>;',
  '}',
  '',
].join('\n');

const PRICING_SCSS = '.pricing {\n  padding: var(--kit-space-16);\n}\n';

/** Pricing first, then Hero: the page order is the layout's, not the files' names. */
const LAYOUT = [
  '# Layout: Shop',
  '',
  '## pricing',
  'Purpose: Show the plans.',
  'Components: Stack, Card',
  '',
  '## hero',
  'Purpose: Say hello.',
  'Components: Heading',
  '',
].join('\n');

const SECTIONS = [{ id: 'pricing' }, { id: 'hero' }];

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

/**
 * The `shop` draft on the kitvas UI kit with the two sections and the generated entry in version 1;
 * `files` replace some of them (`null`: that file is not written).
 */
function shop(files: Record<string, string | null> = {}): DraftStore {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'shop', title: 'Shop', kit: BASE, now: NOW });
  const all: Record<string, string | null> = {
    'md/layout.md': LAYOUT,
    [PRICING_FILE]: PRICING_TSX,
    [HERO_FILE]: HERO_TSX,
    [SCSS_FILE]: PRICING_SCSS,
    'src/tsx/index.tsx': entryTsx(SECTIONS),
    ...files,
  };
  for (const [path, text] of Object.entries(all)) {
    if (text !== null) store.writeText('shop', `v1/${path}`, text);
  }
  return store;
}

const structureOf = (drafts: DraftStore): Promise<StructureView> =>
  readStructure({ drafts, kits: builtinKits(), compiler, etag: etagOf }, 'shop');

function entry(structure: StructureView, id: string): StructureEntryView {
  const found = structure.elements.find((each) => each.id === id);
  assert.ok(found, `no entry ${id}`);
  return found;
}

const isCode = (code: string) => (error: unknown) =>
  error instanceof KitvasError && error.code === code;

/** The Card of the mapped list, from its `<` to the end of `</Card>`. */
const CARD_SOURCE = PRICING_TSX.slice(
  PRICING_TSX.indexOf('<Card key'),
  PRICING_TSX.indexOf('</Card>') + '</Card>'.length,
);

test('a read again works only on the files whose text or kit changed', async () => {
  const drafts = shop();
  const compiled: string[] = [];
  const counting = {
    ...compiler,
    jsxDev: (text: string, file: string) => {
      compiled.push(file);
      return compiler.jsxDev(text, file);
    },
  };
  const read = (kits = builtinKits()) =>
    readStructure({ drafts, kits, compiler: counting, etag: etagOf }, 'shop');
  const first = await read();
  assert.ok(compiled.length > 0);
  compiled.length = 0;
  assert.deepEqual(await read(), first);
  assert.deepEqual(compiled, [], 'no file is read again');
  drafts.writeText('shop', `v1/${HERO_FILE}`, HERO_TSX.replace('<h1>Hello</h1>', '<h2>Hello</h2>'));
  const edited = await read();
  assert.deepEqual(compiled, [HERO_FILE], 'only the edited file');
  assert.deepEqual(entry(edited, 'sections/Hero:h2').text, 'Hello');
  compiled.length = 0;
  // The kit is gone: no file names a kit component any more.
  const gone = await read({ ...builtinKits(), read: () => undefined });
  assert.equal(compiled.length > 0, true, 'every file again for another kit');
  assert.equal(entry(gone, `${P}/Stack/Card`).component, null);
});

test('every element of the latest version is listed in page order with its parent', async () => {
  const structure = await structureOf(shop());
  assert.equal(structure.version, 1);
  assert.deepEqual(
    structure.elements.map((each) => each.id),
    [
      P,
      `${P}/Stack`,
      `${P}/Stack/Text`,
      `${P}/Stack/Card`,
      `${P}/Stack/Card/Text`,
      `${P}/Stack/Input`,
      `${P}/Stack/Checkbox`,
      `${P}/Stack/Checkbox/Text`,
      `${P}/Stack/p`,
      `${P}/Stack/p/strong`,
      `${P}/Stack/Button`,
      'sections/Hero:h1',
    ],
  );
  assert.equal(entry(structure, P).parent, null);
  assert.equal(entry(structure, `${P}/Stack`).parent, P);
  assert.equal(entry(structure, `${P}/Stack/Checkbox/Text`).parent, `${P}/Stack/Checkbox`);
  assert.equal(entry(structure, 'sections/Hero:h1').file, HERO_FILE);
  assert.deepEqual(structure.etags, {
    [HERO_FILE]: etagOf(HERO_TSX),
    [PRICING_FILE]: etagOf(PRICING_TSX),
    [SCSS_FILE]: etagOf(PRICING_SCSS),
  });
});

test('an element says where its < is, and the structure names the version folder', async () => {
  const drafts = shop();
  const structure = await structureOf(drafts);
  const section = entry(structure, P);
  assert.deepEqual([section.file, section.line, section.column], [PRICING_FILE, 7, 5]);
  const hero = entry(structure, 'sections/Hero:h1');
  assert.deepEqual([hero.file, hero.line, hero.column], [HERO_FILE, 2, 10]);
  assert.equal(structure.folder, `${drafts.dir('shop').replaceAll('\\', '/')}/v1`);
  assert.equal(structure.folder.includes('\\'), false);
});

test('an item of a mapped list cannot move as an element; a plain child inside it can', async () => {
  const structure = await structureOf(shop());
  const card = entry(structure, `${P}/Stack/Card`);
  assert.equal(card.movable, 'in-expression');
  assert.equal(card.root, null);
  assert.equal(card.parent, `${P}/Stack`);
  // Only the element's own place counts: a child of the template moves like any other.
  assert.equal(entry(structure, `${P}/Stack/Card/Text`).movable, null);
  // Its siblings outside the expression move as usual.
  assert.equal(entry(structure, `${P}/Stack/Text`).movable, null);
  assert.equal(entry(structure, `${P}/Stack/Button`).movable, null);
});

test('the element a map over a literal array returns is a list item, nothing else is', async () => {
  const structure = await structureOf(shop());
  assert.equal(entry(structure, `${P}/Stack/Card`).item, true);
  // Deeper in the callback: part of the item, not an item of its own.
  assert.equal(entry(structure, `${P}/Stack/Card/Text`).item, false);
  // Outside any map, in an expression or not.
  const plain = [P, `${P}/Stack`, `${P}/Stack/Text`, `${P}/Stack/Checkbox/Text`, `${P}/Stack/p`];
  for (const id of plain) assert.equal(entry(structure, id).item, false, id);
});

test('an element names the roots of the lists around it, outer first', async () => {
  const structure = await structureOf(shop());
  const card = `${P}/Stack/Card`;
  assert.deepEqual(entry(structure, card).lists, [card]);
  assert.deepEqual(entry(structure, `${card}/Text`).lists, [card]);
  const outside = [P, `${P}/Stack`, `${P}/Stack/Text`, `${P}/Stack/Checkbox/Text`, `${P}/Stack/p`];
  for (const id of outside) assert.deepEqual(entry(structure, id).lists, [], id);
});

/** The plans with a list of features in each: a list inside a list item. */
const NESTED_TSX = [
  "import { Card, Heading, Stack } from '@kit';",
  '',
  'const PLANS = [',
  "  { name: 'Starter', features: ['Up to 3 projects', 'Kanban views'] },",
  "  { name: 'Business', features: ['Everything in Pro'] },",
  '];',
  '',
  'export function Pricing(_props: { state: string }) {',
  '  return (',
  '    <section className="pricing">',
  '      <Stack gap="12">',
  '        {PLANS.map((plan) => (',
  '          <Card key={plan.name}>',
  '            <Heading>{plan.name}</Heading>',
  '            <ul>',
  '              {plan.features.map((feature) => (',
  '                <li key={feature}>',
  '                  <span>{feature}</span>',
  '                </li>',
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

test('the root of a list inside a list item is an item too, and its parts are not', async () => {
  const structure = await structureOf(shop({ [PRICING_FILE]: NESTED_TSX }));
  const card = `${P}/Stack/Card`;
  const row = `${card}/ul/li`;
  const facts = (id: string) => {
    const { lists, item, movable } = entry(structure, id);
    return { lists, item, movable };
  };
  assert.deepEqual(facts(card), { lists: [card], item: true, movable: 'in-expression' });
  assert.deepEqual(facts(`${card}/Heading`), { lists: [card], item: false, movable: null });
  assert.deepEqual(facts(`${card}/ul`), { lists: [card], item: false, movable: null });
  assert.deepEqual(facts(row), { lists: [card, row], item: true, movable: 'in-expression' });
  assert.deepEqual(facts(`${row}/span`), { lists: [card, row], item: false, movable: null });
});

test('a list whose copies cannot be counted is named by no root', async () => {
  // A condition at the top of the callback: some items render another element.
  const either = NESTED_TSX.replace(
    '                <li key={feature}>',
    '                feature === \'\' ? <li key="none" /> : <li key={feature}>',
  )
    .replace('{plan.features.map((feature) => (', '{plan.features.map((feature) =>')
    .replace('              ))}', '              )}');
  assert.notEqual(either, NESTED_TSX);
  const structure = await structureOf(shop({ [PRICING_FILE]: either }));
  const rows = structure.elements.filter((each) => each.tag === 'li');
  assert.equal(rows.length, 2);
  for (const row of rows) assert.deepEqual([row.lists, row.item], [null, false], row.id);
  // The outer list is still counted.
  const card = `${P}/Stack/Card`;
  assert.deepEqual(entry(structure, card).lists, [card]);
  assert.equal(entry(structure, card).item, true);
});

test('an inner list over anything but a field of the outer item makes no item', async () => {
  const computed = NESTED_TSX.replace('plan.features.map(', 'plan.features.slice(1).map(');
  assert.notEqual(computed, NESTED_TSX);
  const structure = await structureOf(shop({ [PRICING_FILE]: computed }));
  const row = entry(structure, `${P}/Stack/Card/ul/li`);
  assert.deepEqual([row.lists, row.item], [[`${P}/Stack/Card`, row.id], false]);
});

test('an element mapped over a list the editor cannot change is no list item', async () => {
  // The same section with its plans coming in as a prop.
  const typed = PRICING_TSX.replace(
    "const plans = [{ name: 'Free' }, { name: 'Pro' }];",
    'type Plan = { name: string };',
  );
  const mapped = typed.replace(
    'export function Pricing(_props: { state: string }) {',
    'export function Pricing({ plans }: { state: string; plans: Plan[] }) {',
  );
  assert.notEqual(mapped, typed);
  const structure = await structureOf(shop({ [PRICING_FILE]: mapped }));
  const card = entry(structure, `${P}/Stack/Card`);
  assert.equal(card.movable, 'in-expression');
  assert.equal(card.item, false);
});

/** Lists whose rows differ in what the row holds and in what the list maps over. */
const ROWS_TSX = [
  "const LINKS = [{ id: 'a', icon: 'x' }];",
  '',
  'export function Pricing({ rows }: { state: string; rows: { id: string }[] }) {',
  '  return (',
  '    <section className="pricing">',
  '      <ul>',
  '        {LINKS.map((item) => (',
  '          <li key={item.id}>',
  '            <a href="/a">Go</a>',
  '          </li>',
  '        ))}',
  '      </ul>',
  '      <ol>',
  '        {LINKS.map((item) => (',
  '          <li key={item.id}>',
  '            {item.icon}',
  '            <a href="/b">Go</a>',
  '          </li>',
  '        ))}',
  '      </ol>',
  '      <menu>',
  '        {LINKS.map((item) => (',
  '          <li key={item.id}>',
  '            Text <a href="/c">Go</a>',
  '          </li>',
  '        ))}',
  '      </menu>',
  '      <dl>',
  '        {rows.map((item) => (',
  '          <li key={item.id}>',
  '            <a href="/d">Go</a>',
  '          </li>',
  '        ))}',
  '      </dl>',
  '      <nav>',
  '        {LINKS.map(() => (',
  '          <li key="x">',
  '            <a href="/e">Go</a>',
  '          </li>',
  '        ))}',
  '      </nav>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

test('an element leaves its list as a row when its entry would, as the carry reads it', async () => {
  const structure = await structureOf(shop({ [PRICING_FILE]: ROWS_TSX }));
  const row = (id: string) => entry(structure, id).row;
  // The row's root, and a link in an `li` that holds only it.
  assert.equal(row(`${P}/ul/li`), true);
  assert.equal(row(`${P}/ul/li/a`), true);
  // A link beside `{item.icon}`, or beside text, stays in its copy.
  assert.equal(row(`${P}/ol/li/a`), false);
  assert.equal(row(`${P}/menu/li/a`), false);
  // A list over an array that is no literal of the file, and a callback with no parameter.
  assert.equal(row(`${P}/dl/li`), false);
  assert.equal(row(`${P}/dl/li/a`), false);
  assert.equal(row(`${P}/nav/li`), false);
  // An element in no list is no row.
  assert.equal(row(`${P}/ul`), false);
});

test('a section root moves only as a section; a slot root never leaves its prop', async () => {
  const structure = await structureOf(shop());
  const section = entry(structure, P);
  assert.equal(section.root, 'section');
  assert.equal(section.movable, 'section-root');
  assert.equal(entry(structure, 'sections/Hero:h1').root, 'section');
  const slot = entry(structure, `${P}/Stack/Checkbox/Text`);
  assert.equal(slot.root, 'slot');
  assert.equal(slot.movable, 'slot-root');
  assert.equal(slot.text, 'Add a helmet');
  const stack = entry(structure, `${P}/Stack`);
  assert.equal(stack.root, null);
  assert.equal(stack.movable, null);
});

test('accepts and interactive follow the catalog and the HTML tag', async () => {
  const structure = await structureOf(shop());
  const facts = (id: string) => {
    const { component, accepts, interactive } = entry(structure, id);
    return { component, accepts, interactive };
  };
  assert.deepEqual(facts(`${P}/Stack`), { component: 'Stack', accepts: true, interactive: false });
  assert.deepEqual(facts(`${P}/Stack/Input`), {
    component: 'Input',
    accepts: false,
    interactive: true,
  });
  // Checkbox's `label` is a node, but it has no children.
  assert.deepEqual(facts(`${P}/Stack/Checkbox`), {
    component: 'Checkbox',
    accepts: false,
    interactive: true,
  });
  assert.deepEqual(facts(`${P}/Stack/Button`), {
    component: 'Button',
    accepts: true,
    interactive: true,
  });
  assert.deepEqual(facts(`${P}/Stack/p`), { component: null, accepts: true, interactive: false });
  assert.deepEqual(facts(P), { component: null, accepts: true, interactive: false });
});

test('text mixed with elements is marked, and props and text are read as written', async () => {
  const structure = await structureOf(shop());
  assert.equal(entry(structure, `${P}/Stack/p`).mixed, true);
  assert.equal(entry(structure, `${P}/Stack`).mixed, false);
  const plans = entry(structure, `${P}/Stack/Text`);
  assert.deepEqual(plans.props, ['tone']);
  assert.equal(plans.text, 'Plans');
  assert.equal(plans.tag, 'Text');
  assert.deepEqual(entry(structure, P).props, ['className']);
  assert.deepEqual(entry(structure, `${P}/Stack`).props, ['gap']);
  assert.deepEqual(entry(structure, `${P}/Stack/Card`).props, ['key']);
  // `{plan.name}` is an expression, not a text.
  assert.equal(entry(structure, `${P}/Stack/Card/Text`).text, null);
});

test('a long text is cut to 80 characters', async () => {
  const hero = HERO_TSX.replace('Hello', 'A'.repeat(120));
  const structure = await structureOf(shop({ [HERO_FILE]: hero }));
  assert.equal(entry(structure, 'sections/Hero:h1').text, 'A'.repeat(80));
});

test("the hash is over the element's whole source, and the subtree is that source", async () => {
  const drafts = shop();
  const structure = await structureOf(drafts);
  assert.equal(entry(structure, `${P}/Stack/Card`).hash, hashOf(CARD_SOURCE));
  const subtree = await readSubtree({ drafts, compiler }, 'shop', `${P}/Stack/Card`);
  assert.deepEqual(subtree, {
    id: `${P}/Stack/Card`,
    file: PRICING_FILE,
    hash: hashOf(CARD_SOURCE),
    source: CARD_SOURCE,
  });
  const button = await readSubtree({ drafts, compiler }, 'shop', `${P}/Stack/Button`);
  assert.equal(button.source, '<Button>Buy</Button>');
});

test('the subtree of an element that is not there is refused as not found', async () => {
  const drafts = shop();
  await assert.rejects(
    readSubtree({ drafts, compiler }, 'shop', `${P}/Grid`),
    isCode('EDIT_ELEMENT_NOT_FOUND'),
  );
  await assert.rejects(
    readSubtree({ drafts, compiler }, 'shop', 'sections/Gone:div'),
    isCode('EDIT_ELEMENT_NOT_FOUND'),
  );
});

test('each section names its root element, in layout order, never one of index.tsx', async () => {
  const structure = await structureOf(shop());
  assert.deepEqual(structure.sections, [
    { id: 'pricing', element: P, purpose: 'Show the plans.' },
    { id: 'hero', element: 'sections/Hero:h1', purpose: 'Say hello.' },
  ]);
  // The layers tree shows each section by that root, so the ids must be the same.
  for (const section of structure.sections) {
    assert.equal(entry(structure, section.element ?? '').root, 'section');
  }
  // No build is needed: the roots come from the section files themselves.
  const unbuilt = await structureOf(shop({ 'src/tsx/index.tsx': null }));
  assert.deepEqual(
    unbuilt.sections.map((section) => section.element),
    [P, 'sections/Hero:h1'],
  );
  // A section whose file does not compile has no root to show.
  const broken = await structureOf(shop({ [HERO_FILE]: HERO_TSX.replace('</h1>', '</h2>') }));
  assert.equal(broken.sections[1]?.element, null);
});

const GRID_FILE = 'src/tsx/sections/Grid.tsx';
const G = 'sections/Grid';

/** The `shop` draft with the one section `grid`, whose file is `tsx`. */
function gridShop(tsx: string): DraftStore {
  const layout = '# Layout: Shop\n\n## grid\nPurpose: Show the cells.\nComponents: Stack\n';
  return shop({
    'md/layout.md': layout,
    [GRID_FILE]: tsx,
    [PRICING_FILE]: null,
    [HERO_FILE]: null,
    [SCSS_FILE]: null,
    'src/tsx/index.tsx': null,
  });
}

const returnedIds = (structure: StructureView): string[] =>
  structure.elements.filter((each) => each.returned).map((each) => each.id);

test("a statement's JSX above the return is a root with no section", async () => {
  const structure = await structureOf(
    gridShop(
      [
        "const ITEMS = ['a', 'b'];",
        '',
        'export function Grid(_props: { state: string }) {',
        '  const cells = ITEMS.map((item) => <div key={item}>{item}</div>);',
        '  const icon = <svg />;',
        '  return (',
        '    <section>',
        '      {icon}',
        '      <ul>{cells}</ul>',
        '    </section>',
        '  );',
        '}',
        '',
      ].join('\n'),
    ),
  );
  // The statement's element keeps its standing: the top of a JSX tree, with no siblings.
  const held = entry(structure, `${G}:div`);
  assert.deepEqual([held.root, held.movable, held.returned], ['section', 'section-root', false]);
  assert.equal(entry(structure, `${G}:svg`).returned, false);
  assert.deepEqual(returnedIds(structure), [`${G}:section`]);
  assert.equal(entry(structure, `${G}:section`).root, 'section');
  assert.deepEqual(structure.sections, [
    { id: 'grid', element: `${G}:section`, purpose: 'Show the cells.' },
  ]);
});

test('a section with a return a state marks each, and names the first', async () => {
  const structure = await structureOf(
    gridShop(
      [
        'export function Grid({ state }: { state: string }) {',
        '  if (state === \'loading\') return <section aria-busy="true" />;',
        "  if (state === 'empty') {",
        '    return (',
        '      <section>',
        '        <p>None</p>',
        '      </section>',
        '    );',
        '  }',
        '  return <section />;',
        '}',
        '',
      ].join('\n'),
    ),
  );
  assert.deepEqual(returnedIds(structure), [`${G}:section`, `${G}:section.2`, `${G}:section.3`]);
  assert.equal(structure.sections[0]?.element, `${G}:section`);
});

test('a component the reader cannot find returns nothing', async () => {
  const structure = await structureOf(
    gridShop("import { memo } from 'react';\n\nexport const Grid = memo(() => <section />);\n"),
  );
  assert.equal(entry(structure, `${G}:section`).root, 'section');
  assert.deepEqual(returnedIds(structure), []);
  assert.equal(structure.sections[0]?.element, null);
});

test("a sketch's roots are what its two components return", async () => {
  const { store } = tempDrafts();
  createDraft(store, {
    slug: 'shop',
    title: 'Chip',
    kit: BASE,
    now: NOW,
    kind: 'craft',
    craft: { subject: 'component', name: 'Chip', description: 'A chip.' },
  });
  store.writeText(
    'shop',
    'v1/src/tsx/sketches/A.tsx',
    [
      'export function ChipA({ label }: { label: string }) {',
      '  const dot = <i />;',
      '  return <span>{dot}{label}</span>;',
      '}',
      '',
      'export function ChipAExample() {',
      '  return <ChipA label="Example" />;',
      '}',
      '',
    ].join('\n'),
  );
  const structure = await structureOf(store);
  assert.deepEqual(
    returnedIds(structure).filter((id) => id.startsWith('sketches/A:')),
    ['sketches/A:span', 'sketches/A:ChipA'],
  );
  assert.equal(entry(structure, 'sketches/A:i').root, 'section');
});

test('a file that does not compile lists no elements but keeps its ETag', async () => {
  // A closing tag that does not match: esbuild refuses the file.
  const broken = HERO_TSX.replace('</h1>', '</h2>');
  const structure = await structureOf(shop({ [HERO_FILE]: broken }));
  assert.equal(
    structure.elements.some((each) => each.file === HERO_FILE),
    false,
  );
  assert.equal(structure.etags[HERO_FILE], etagOf(broken));
  assert.equal(entry(structure, P).root, 'section');
});

test('inspect answers the same hash and move refusal as the structure', async () => {
  const drafts = shop();
  const structure = await structureOf(drafts);
  for (const id of [P, `${P}/Stack`, `${P}/Stack/Card`, `${P}/Stack/Checkbox/Text`]) {
    const inspected = await inspectElement(
      { drafts, kits: builtinKits(), compiler, etag: etagOf },
      'shop',
      id,
    );
    const listed = entry(structure, id);
    assert.equal(inspected.hash, listed.hash, id);
    assert.equal(inspected.movable, listed.movable, id);
  }
});

test("the draft's own props draw a section and a thing; a part in a section's folder gets its props from that section", () => {
  assert.deepEqual(drawnWithProps('src/tsx/sections/Inbox.tsx', undefined), ['Inbox']);
  assert.deepEqual(drawnWithProps('src/tsx/board/Badge1.tsx', undefined), ['Badge1']);
  assert.deepEqual(drawnWithProps('src/tsx/sections/inbox/Row.tsx', undefined), []);
});
