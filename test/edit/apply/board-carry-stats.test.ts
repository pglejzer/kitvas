// Stats whose cards draw helpers of their file, styled by rules nested in the section's root rule
// (plan 31, FX4), carried into a thing through whole requests: where those rules land.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createDraft, thingFiles } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { sectionScss } from '../../../src/edit/app/structure/section-files.ts';
import { type ApplyEditsDeps, applyEdits, type EditOp } from '../../../src/edit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import {
  NOW,
  readVersionFiles,
  tempDrafts,
  writeVersionFiles,
} from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

const BASE = { id: 'kitvas-ui', version: '1.10.0', hash: 'b'.repeat(64) };
const LATER = new Date('2026-11-28T09:00:00.000Z');
const BOARD = 'board/things.json';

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

/** A draft with the stats alone, its board empty, and the things `Grid1` and `Next1` to come. */
function statsDraft() {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'stats', title: 'Stats', kit: BASE, now: NOW });
  writeVersionFiles(store, 'stats', 1, STATS_DRAFT);
  const { tsx, scss } = thingFiles('Grid1');
  const next = thingFiles('Next1');
  const files = [...Object.keys(STATS_DRAFT), tsx, scss, next.tsx, next.scss];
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
  return { send, read, tsx, scss, next: next.scss };
}

const add = (name: string): EditOp => ({
  op: 'addThing',
  name,
  x: 40,
  y: 40,
  box: 320,
  card: 1280,
});

test("a stats grid goes into a thing with its helpers above the thing's function and its nested rules, and back", async () => {
  const { send, read, tsx, scss } = statsDraft();
  const start = read();
  const out = await send([
    add('Grid1'),
    {
      op: 'moveElement',
      id: 'sections/Stats:section/Grid',
      anchor: 'board/Grid1:div',
      place: 'first',
    },
  ]);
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

/** A copy of the line of the stats, pasted into `anchor`. */
const paste = (anchor: string, from = STATS_FILE): EditOp => ({
  op: 'insertElement',
  anchor,
  place: 'last',
  source: '<p className="stats__sr">Key numbers</p>',
  from,
});

const SR = '  .stats__sr {\n    position: absolute;\n    clip-path: inset(50%);\n  }\n';

// Failed while a nested rule went into the first rule of the thing's sheet, wherever the element
// landed: `Stack` around the root writes no `grid1`, so the pasted line had lost its look.
test('a nested rule goes into the rule of a class written around the place it lands in', async () => {
  const { send, read, scss } = statsDraft();
  await send([add('Grid1')]);
  const root = 'board/Grid1:div';
  await send([{ op: 'wrapElements', first: root, last: root, open: '<div className="wide">' }]);
  await send([paste('board/Grid1:div')]);
  assert.equal(read()[scss], `.grid1 {\n}\n\n.wide {\n${SR}}\n`);
  await send([paste('board/Grid1:div')]);
  assert.equal(read()[scss], `.grid1 {\n}\n\n.wide {\n${SR}}\n`, 'it is there already');
});

test('where no class is written around the place, a nested rule counts on things alone, and goes on to the next', async () => {
  const { send, read, tsx, scss, next } = statsDraft();
  await send([add('Grid1'), add('Next1')]);
  const root = 'board/Grid1:div';
  await send([{ op: 'wrapElements', first: root, last: root, open: '<Stack>' }]);
  await send([paste('board/Grid1:Stack')]);
  assert.equal(read()[scss], `.grid1 {\n}\n\n[data-thing] {\n${SR}}\n`);
  await send([paste('board/Grid1:Stack')]);
  assert.equal(read()[scss], `.grid1 {\n}\n\n[data-thing] {\n${SR}}\n`, 'it is there already');
  await send([paste('board/Next1:div', tsx)]);
  assert.equal(read()[next], `.next1 {\n${SR}}\n`);
});
