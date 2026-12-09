import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { parseBoard } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { sectionScss } from '../../../src/edit/app/structure/section-files.ts';
import { type ApplyEditsDeps, applyEdits, type EditOp } from '../../../src/edit/index.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import {
  GOOD_LAYOUT,
  readVersionFiles,
  shopDraft,
  writeVersionFiles,
} from '../../helpers/draft/drafts.ts';
import { FIXTURE_KITS } from '../../helpers/kit/kits.ts';

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

const BOARD = 'board/things.json';
const TSX = 'src/tsx/board/Quote.tsx';
const SCSS = 'src/scss/board/quote.scss';
const HERO = 'src/tsx/sections/Hero.tsx';
const HERO_SCSS = 'src/scss/sections/hero.scss';
const FILES = [BOARD, TSX, SCSS, HERO, HERO_SCSS];
const ROOT = 'board/Quote:div';
const LATER = new Date('2026-11-23T09:00:00.000Z');

const ADD: EditOp = { op: 'addThing', name: 'Quote', x: 10, y: 20, box: 320, card: 1280 };
const SAVE: EditOp = {
  op: 'insertElement',
  anchor: ROOT,
  place: 'first',
  source: '<Button>Save</Button>',
};

const QUOTE_TSX = 'export function Quote() {\n  return <div className="quote"></div>;\n}\n';
const THINGS = `${JSON.stringify(
  { schemaVersion: 1, things: [{ name: 'Quote', x: 10, y: 20, box: 320, card: 1280 }] },
  null,
  2,
)}\n`;

/** The `shop` draft with a layout; `with` puts a thing `Quote` on its board already. */
function setup(withThing = false) {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, { 'md/layout.md': GOOD_LAYOUT });
  if (withThing) {
    writeVersionFiles(store, 'shop', 1, {
      [BOARD]: THINGS,
      [TSX]: QUOTE_TSX,
      [SCSS]: '.quote {\n}\n',
    });
  }
  const deps: ApplyEditsDeps = {
    drafts: store,
    // The shop draft is of the tiny kit, which has the Button the thing takes.
    kits: createFolderKitStore(FIXTURE_KITS),
    compiler,
    now: () => LATER,
    etag: etagOf,
    sectionScss: (slug, version, tsxFile) => sectionScss(store, slug, version, tsxFile),
  };
  let version = 1;
  /** One request at the version the editor shows: the first edit starts v2. */
  async function send(ops: EditOp[]) {
    const etags = Object.fromEntries(
      FILES.flatMap((file): [string, string][] => {
        const text = store.readText('shop', `v${version}/${file}`);
        return text === undefined ? [] : [[file, etagOf(text)]];
      }),
    );
    const result = await applyEdits(deps, { slug: 'shop', version, ops, etags });
    if (result.outcome === 'applied') version = result.version;
    return result;
  }
  const files = () => readVersionFiles(store, 'shop', version, FILES);
  return { store, send, files };
}

test('addThing then insertElement in one request fills the new thing, and the inverse removes it all', async () => {
  const { send, files } = setup();
  const before = files();
  const result = await send([ADD, SAVE]);
  assert.ok(result.outcome === 'applied', JSON.stringify(result));
  const after = files();
  assert.ok(after[TSX]?.includes('<Button>Save</Button>'));
  assert.ok(after[TSX]?.includes("from '@kit'"));
  assert.equal(after[SCSS], '.quote {\n}\n');
  assert.deepEqual(parseBoard(after[BOARD] ?? '').things, [
    { name: 'Quote', x: 10, y: 20, box: 320, card: 1280 },
  ]);
  assert.ok(result.created.includes('board/Quote:div/Button'));
  const undone = await send(result.inverse);
  assert.ok(undone.outcome === 'applied', JSON.stringify(undone));
  assert.deepEqual(files(), { ...before });
});

test("insertElement inside a thing's empty root puts the component there", async () => {
  const { send, files } = setup(true);
  const result = await send([SAVE]);
  assert.ok(result.outcome === 'applied', JSON.stringify(result));
  const text = files()[TSX] ?? '';
  assert.ok(text.includes('<Button>Save</Button>'));
  assert.ok(text.indexOf('<div className="quote">') < text.indexOf('<Button>'));
  // Only the thing's file changed: the board file and the sheet are as they were.
  assert.equal(files()[BOARD], THINGS);
  assert.equal(files()[SCSS], '.quote {\n}\n');
});

test("a thing's root is not moved or removed as an element and takes no second element", async () => {
  const { send, files } = setup(true);
  const before = files();
  const removed = await send([{ op: 'removeElement', id: ROOT }]);
  assert.ok(removed.outcome === 'refused');
  assert.equal(removed.refusals[0]?.reason, 'section-root');
  const beside = await send([{ ...SAVE, place: 'after' }]);
  assert.equal(beside.outcome, 'refused');
  assert.deepEqual(files(), { ...before });
});

test('placeThing changes only board/things.json, and removeThing and its inverse give the files back byte for byte', async () => {
  const { send, files } = setup(true);
  const start = files();
  const placed = await send([{ op: 'placeThing', name: 'Quote', x: -300, y: 40 }]);
  assert.ok(placed.outcome === 'applied', JSON.stringify(placed));
  assert.deepEqual(Object.keys(placed.etags), [BOARD]);
  assert.deepEqual(parseBoard(files()[BOARD] ?? '').things[0], {
    name: 'Quote',
    x: -300,
    y: 40,
    box: 320,
    card: 1280,
  });
  const moved = files();
  assert.equal(moved[TSX], start[TSX]);
  const removed = await send([{ op: 'removeThing', name: 'Quote' }]);
  assert.ok(removed.outcome === 'applied', JSON.stringify(removed));
  // A removed file is answered with no ETag, so the editor forgets the one it had.
  assert.equal(removed.etags[TSX], '');
  assert.equal(removed.etags[SCSS], '');
  assert.equal(files()[TSX], undefined);
  assert.equal(files()[SCSS], undefined);
  assert.deepEqual(parseBoard(files()[BOARD] ?? '').things, []);
  const back = await send(removed.inverse);
  assert.ok(back.outcome === 'applied', JSON.stringify(back));
  assert.deepEqual(files(), { ...moved });
  const undone = await send(placed.inverse);
  assert.ok(undone.outcome === 'applied', JSON.stringify(undone));
  assert.deepEqual(files(), { ...start });
});

test('add, fill, place and remove: four undos and four redos give the files back byte for byte', async () => {
  const { send, files } = setup();
  const states = [files()];
  const inverses: EditOp[][] = [];
  const ops: EditOp[][] = [
    [ADD],
    [SAVE],
    [{ op: 'placeThing', name: 'Quote', x: 99, y: -5 }],
    [{ op: 'removeThing', name: 'Quote' }],
  ];
  for (const request of ops) {
    const result = await send(request);
    assert.ok(result.outcome === 'applied', JSON.stringify(result));
    inverses.push(result.inverse);
    states.push(files());
  }
  const redos: EditOp[][] = [];
  for (const at of [3, 2, 1, 0]) {
    const result = await send(inverses[at] ?? []);
    assert.ok(result.outcome === 'applied', JSON.stringify(result));
    redos.unshift(result.inverse);
    assert.deepEqual(files(), { ...states[at] });
  }
  for (const [at, redo] of redos.entries()) {
    const result = await send(redo);
    assert.ok(result.outcome === 'applied', JSON.stringify(result));
    assert.deepEqual(files(), { ...states[at + 1] });
  }
});

/** The hero section; `declaration` is a local variable its paragraph names. */
const heroTsx = (declaration: string | null): string =>
  [
    "import { Button } from '@kit';",
    '',
    'export function Hero() {',
    ...(declaration === null ? [] : [declaration]),
    '  return (',
    '    <section className="hero">',
    '      <Button>Save</Button>',
    `      <p>${declaration === null ? 'Hi' : '{label}'}</p>`,
    '    </section>',
    '  );',
    '}',
    '',
  ].join('\n');

const EMPTY_BOARD = `${JSON.stringify({ schemaVersion: 1, things: [] }, null, 2)}\n`;
const PARAGRAPH = 'sections/Hero:section/p';
const OUT: EditOp = { op: 'moveElement', id: PARAGRAPH, anchor: ROOT, place: 'first' };

function withHero(declaration: string | null) {
  const setupped = setup();
  writeVersionFiles(setupped.store, 'shop', 1, {
    [BOARD]: EMPTY_BOARD,
    [HERO]: heroTsx(declaration),
    [HERO_SCSS]: '.hero {\n}\n',
  });
  return setupped;
}

test('an element goes from a section into a new thing and back: every file byte for byte, also after undo', async () => {
  const { send, files } = withHero(null);
  const start = files();
  const out = await send([ADD, OUT]);
  assert.ok(out.outcome === 'applied', JSON.stringify(out));
  const outside = files();
  // It stands in its section's root, which the section keeps.
  assert.ok(outside[TSX]?.includes('<section className="hero"><p>Hi</p></section>'));
  assert.ok(!outside[HERO]?.includes('<p>'));
  const back = await send([
    {
      op: 'moveElement',
      id: 'board/Quote:div/section/p',
      anchor: 'sections/Hero:section/Button',
      place: 'after',
    },
    { op: 'removeThing', name: 'Quote' },
  ]);
  assert.ok(back.outcome === 'applied', JSON.stringify(back));
  assert.deepEqual(files(), { ...start });
  const undone = await send(back.inverse);
  assert.ok(undone.outcome === 'applied', JSON.stringify(undone));
  assert.deepEqual(files(), { ...outside });
  const undoneOut = await send(out.inverse);
  assert.ok(undoneOut.outcome === 'applied', JSON.stringify(undoneOut));
  assert.deepEqual(files(), { ...start });
});

test('a subtree that names a variable takes its declaration along, and back gives every file back', async () => {
  const { send, files } = withHero("  const label = 'Hi';");
  const start = files();
  const out = await send([ADD, OUT]);
  assert.ok(out.outcome === 'applied', JSON.stringify(out));
  const outside = files();
  assert.equal(
    outside[TSX],
    [
      'export function Quote() {',
      "  const label = 'Hi';",
      '  return <div className="quote"><section className="hero"><p>{label}</p></section></div>;',
      '}',
      '',
    ].join('\n'),
  );
  // The section keeps its own declaration: what stays there may read it.
  assert.ok(outside[HERO]?.includes("  const label = 'Hi';"));
  // Back home the section has it alike: nothing but the paragraph comes back.
  const back = await send([
    {
      op: 'moveElement',
      id: 'board/Quote:div/section/p',
      anchor: 'sections/Hero:section/Button',
      place: 'after',
    },
    { op: 'removeThing', name: 'Quote' },
  ]);
  assert.ok(back.outcome === 'applied', JSON.stringify(back));
  assert.deepEqual(files(), { ...start });
  const undone = await send(back.inverse);
  assert.ok(undone.outcome === 'applied', JSON.stringify(undone));
  assert.deepEqual(files(), { ...outside });
});

const quoteWith = (...children: string[]): string =>
  [
    'export function Quote() {',
    '  return (',
    '    <div className="quote">',
    ...children.map((child) => `      ${child}`),
    '    </div>',
    '  );',
    '}',
    '',
  ].join('\n');

test('a thing is one box: unwrap of its root is refused thing-root when it holds more than one element', async () => {
  const { store, send, files } = setup(true);
  writeVersionFiles(store, 'shop', 1, {
    [TSX]: quoteWith('<p>One</p>', '<p>Two</p>'),
    [HERO]: [
      'export function Hero() {',
      '  return (',
      '    <section className="hero">',
      '      <h1>Shop</h1>',
      '      <p>Open</p>',
      '    </section>',
      '  );',
      '}',
      '',
    ].join('\n'),
    [HERO_SCSS]: '.hero {\n}\n',
  });
  const before = files();
  const refused = await send([{ op: 'unwrapElement', id: ROOT }]);
  assert.ok(refused.outcome === 'refused', JSON.stringify(refused));
  assert.equal(refused.refusals[0]?.reason, 'thing-root');
  assert.deepEqual(files(), { ...before });
  // An element inside the thing that holds two is no root: it unwraps as anywhere.
  writeVersionFiles(store, 'shop', 1, {
    [TSX]: quoteWith('<section>', '  <p>One</p>', '  <p>Two</p>', '</section>'),
  });
  const inner = await send([{ op: 'unwrapElement', id: 'board/Quote:div/section' }]);
  assert.ok(inner.outcome === 'applied', JSON.stringify(inner));
  assert.equal(files()[TSX], quoteWith('<p>One</p>', '<p>Two</p>'));
  // A section's root with two children still gives a fragment.
  const section = await send([{ op: 'unwrapElement', id: 'sections/Hero:section' }]);
  assert.ok(section.outcome === 'applied', JSON.stringify(section));
  assert.ok(files()[HERO]?.includes('<>\n      <h1>Shop</h1>'));
});

test("unwrap of a thing's root that holds one element applies: that element is the root now", async () => {
  const { store, send, files } = setup(true);
  writeVersionFiles(store, 'shop', 1, { [TSX]: quoteWith('<p>One</p>') });
  const applied = await send([{ op: 'unwrapElement', id: ROOT }]);
  assert.ok(applied.outcome === 'applied', JSON.stringify(applied));
  const text = files()[TSX] ?? '';
  assert.ok(text.includes('<p>One</p>'));
  assert.ok(!text.includes('<div'));
  assert.ok(!text.includes('<>'));
});

test('the 31st thing is refused with board-full through applyEdits', async () => {
  const { store, send } = setup(true);
  const things = Array.from({ length: 30 }, (_, at) => ({
    name: at === 0 ? 'Quote' : `Thing${at}`,
    x: 0,
    y: 0,
    box: 100,
    card: 1280,
  }));
  writeVersionFiles(store, 'shop', 1, { [BOARD]: JSON.stringify({ schemaVersion: 1, things }) });
  const result = await send([{ ...ADD, name: 'Another' } as EditOp]);
  assert.ok(result.outcome === 'refused', JSON.stringify(result));
  assert.equal(result.refusals[0]?.reason, 'board-full');
});
