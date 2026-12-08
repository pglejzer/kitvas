// A part of a list row carried onto the board as a detached copy, through whole requests: the
// thing holds the values of the copy the person pressed as literals and the board remembers them
// (`origin`), Put back gives each unchanged literal its expression back over the original, and
// every undo gives every file back byte for byte.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createDraft, parseBoard, thingFiles } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { sectionScss } from '../../../src/edit/app/structure/section-files.ts';
import { type ApplyEditsDeps, applyEdits, type EditOp } from '../../../src/edit/index.ts';
import { PLUGIN_ROOT, type Recorded } from '../../../src/shared/index.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import {
  NOW,
  readVersionFiles,
  tempDrafts,
  writeVersionFiles,
} from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';
import { BADGE_ID, ROSTER, ROSTER_FILE, ROW, ROW_BADGE, ROW_FILE } from '../carry/sections.ts';

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

const BASE = { id: 'kitvas-ui', version: '1.3.0', hash: 'b'.repeat(64) };
const LATER = new Date('2026-11-28T09:00:00.000Z');
const BOARD = 'board/things.json';
const THING = 'Badge1';
const THING_BADGE = `board/${THING}:div/Badge`;

const LEAF_FILE = 'src/tsx/sections/roster/Leaf.tsx';
/** A part whose badge is given an icon element and a function by where it is drawn. */
const LEAF = [
  "import type { ReactNode } from 'react';",
  "import { Badge } from '@kit';",
  "import { SparkIcon } from '../../icons.tsx';",
  '',
  'export function Leaf(p: { name: string; icon?: ReactNode; pick: () => void }) {',
  '  return (',
  '    <li className="roster__leaf">',
  '      <Badge label={p.name} icon={p.icon ?? <SparkIcon />} onPick={p.pick} />',
  '    </li>',
  '  );',
  '}',
  '',
].join('\n');

const FILES: Record<string, string> = {
  'md/layout.md': '# Layout: Team\n\n## roster\nPurpose: List the team.\nComponents: Badge, Text\n',
  [ROSTER_FILE]: ROSTER,
  [ROW_FILE]: ROW,
  [LEAF_FILE]: LEAF,
  'src/scss/sections/roster.scss': '.roster {\n  display: grid;\n}\n',
  [BOARD]: `${JSON.stringify({ schemaVersion: 1, things: [] }, null, 2)}\n`,
};

function setup() {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'team', title: 'Team', kit: BASE, now: NOW });
  writeVersionFiles(store, 'team', 1, FILES);
  const { tsx, scss } = thingFiles(THING);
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
  /** One request at the version the editor shows, as it answers. */
  async function apply(ops: EditOp[]) {
    const etags = Object.fromEntries(
      files.flatMap((file): [string, string][] => {
        const text = store.readText('team', `v${version}/${file}`);
        return text === undefined ? [] : [[file, etagOf(text)]];
      }),
    );
    const result = await applyEdits(deps, { slug: 'team', version, ops, etags });
    if (result.outcome === 'applied') version = result.version;
    return result;
  }
  /** One request that must apply. */
  async function send(ops: EditOp[]) {
    const result = await apply(ops);
    assert.ok(result.outcome === 'applied', JSON.stringify(result));
    return result;
  }
  const read = () => readVersionFiles(store, 'team', version, files);
  return { apply, send, read, tsx };
}

const ADD: EditOp = { op: 'addThing', name: THING, x: 40, y: 40, box: 320, card: 1280 };

/** The badge of the row the person pressed, copied into the thing with the values it had. */
const detached = (reads: { slot: string | number; value: string | number }[]): EditOp => ({
  op: 'insertElement',
  anchor: `board/${THING}:div`,
  place: 'first',
  source: ROW_BADGE,
  from: ROW_FILE,
  detached: { of: BADGE_ID, reads: reads.map((read) => ({ id: BADGE_ID, ...read })) },
});

const READS = [
  { slot: 'label', value: 'Nadia Petrova' },
  { slot: 'size', value: 24 },
];
const LITERAL_BADGE = '<Badge label="Nadia Petrova" size={24} tone={TONE} />';
const RECORDED: Recorded[] = [
  { element: 0, slot: 'label', expression: '{member.name}', value: 'Nadia Petrova' },
  { element: 0, slot: 'size', expression: '{p.dense ? 24 : 32}', value: 24 },
];

/** Put back as the page sends it: the thing's element over the original, and the thing goes. */
const putBack = (source: string): EditOp[] => [
  { op: 'replaceElement', id: BADGE_ID, source, restore: RECORDED },
  { op: 'removeThing', name: THING },
];

test('a detached copy holds the literals, the board remembers them, the row stays, and undo gives every file back', async () => {
  const { send, read, tsx } = setup();
  const start = read();
  const out = await send([ADD, detached(READS)]);
  const outside = read();
  assert.equal(
    outside[tsx],
    [
      "import { Badge } from '@kit';",
      '',
      "const TONE = 'calm';",
      '',
      `export function ${THING}() {`,
      `  return <div className="badge1">${LITERAL_BADGE}</div>;`,
      '}',
      '',
    ].join('\n'),
  );
  assert.equal(outside[ROW_FILE], ROW);
  assert.equal(outside[ROSTER_FILE], ROSTER);
  // Needs the board's schema to keep `origin` (written beside this task).
  assert.deepEqual(parseBoard(outside[BOARD]).things[0]?.origin, { id: BADGE_ID, reads: RECORDED });
  await send(out.inverse);
  assert.deepEqual(read(), start);
});

// Failed while a place with no value refused the carry as scope.
test('a place with no value is written as null, never refused, and Put back gives it back', async () => {
  const { send, read, tsx } = setup();
  const start = read();
  await send([ADD, detached(READS.slice(0, 1))]);
  const literal = '<Badge label="Nadia Petrova" size={null} tone={TONE} />';
  assert.ok(read()[tsx]?.includes(literal), JSON.stringify(read()[tsx]));
  const restore: Recorded[] = [
    { element: 0, slot: 'label', expression: '{member.name}', value: 'Nadia Petrova' },
    { element: 0, slot: 'size', expression: '{p.dense ? 24 : 32}', value: null },
  ];
  assert.deepEqual(parseBoard(read()[BOARD]).things[0]?.origin, { id: BADGE_ID, reads: restore });
  await send([
    { op: 'replaceElement', id: BADGE_ID, source: literal, restore },
    { op: 'removeThing', name: THING },
  ]);
  assert.deepEqual(read(), start);
});

const LEAF_BADGE_ID = 'sections/roster/Leaf:li/Badge';
const LEAF_BADGE = '<Badge label={p.name} icon={p.icon ?? <SparkIcon />} onPick={p.pick} />';
const LEAF_LITERAL = '<Badge label="Inbox" icon={<SparkIcon size={16} />} onPick={null} />';
const LEAF_RECORDED: Recorded[] = [
  { element: 0, slot: 'label', expression: '{p.name}', value: 'Inbox' },
  {
    element: 0,
    slot: 'icon',
    expression: '{p.icon ?? <SparkIcon />}',
    value: { element: 'SparkIcon', props: { size: 16 }, children: [] },
  },
  { element: 0, slot: 'onPick', expression: '{p.pick}', value: null },
];

// Failed while a place that held an element or a function had no read, and refused as scope.
test('a copy whose places hold an icon element and a function: the icon comes with its import, the function is null, and Put back gives every file back', async () => {
  const { send, read, tsx } = setup();
  const start = read();
  const carry: EditOp[] = [
    ADD,
    {
      op: 'insertElement',
      anchor: `board/${THING}:div`,
      place: 'first',
      source: LEAF_BADGE,
      from: LEAF_FILE,
      detached: {
        of: LEAF_BADGE_ID,
        reads: [
          { id: LEAF_BADGE_ID, slot: 'label', value: 'Inbox' },
          {
            id: LEAF_BADGE_ID,
            slot: 'icon',
            value: { element: 'SparkIcon', props: { size: 16 }, children: [] },
          },
        ],
      },
    },
  ];
  const out = await send(carry);
  const outside = read();
  assert.ok(outside[tsx]?.includes(LEAF_LITERAL), JSON.stringify(outside[tsx]));
  // The icon's file is two folders up from the row and one from the thing.
  assert.ok(
    outside[tsx]?.includes("import { SparkIcon } from '../icons.tsx';"),
    JSON.stringify(outside[tsx]),
  );
  assert.equal(outside[LEAF_FILE], LEAF);
  assert.deepEqual(parseBoard(outside[BOARD]).things[0]?.origin, {
    id: LEAF_BADGE_ID,
    reads: LEAF_RECORDED,
  });
  await send(out.inverse);
  assert.deepEqual(read(), start);
  await send(carry);
  await send([
    { op: 'replaceElement', id: LEAF_BADGE_ID, source: LEAF_LITERAL, restore: LEAF_RECORDED },
    { op: 'removeThing', name: THING },
  ]);
  assert.deepEqual(read(), start);
});

test('Put back gives the original its expressions back with no second element, and undo is byte for byte', async () => {
  const { send, read } = setup();
  const start = read();
  await send([ADD, detached(READS)]);
  const outside = read();
  const back = await send(putBack(LITERAL_BADGE));
  assert.deepEqual(read(), start);
  assert.equal(read()[ROW_FILE]?.split('<Badge').length, 2);
  await send(back.inverse);
  assert.deepEqual(read(), outside);
});

test('Put back keeps a literal the person changed, in every row, and restores the rest', async () => {
  const { send, read } = setup();
  await send([ADD, detached(READS)]);
  await send([
    {
      op: 'setProp',
      id: THING_BADGE,
      name: 'label',
      value: { kind: 'string', value: 'Mira Chen' },
      before: { kind: 'string', value: 'Nadia Petrova' },
      after: null,
    },
  ]);
  const changed = LITERAL_BADGE.replace('"Nadia Petrova"', () => '"Mira Chen"');
  await send(putBack(changed));
  const restored = '<Badge label="Mira Chen" size={p.dense ? 24 : 32} tone={TONE} />';
  assert.equal(
    read()[ROW_FILE],
    ROW.replace(ROW_BADGE, () => restored),
  );
});
