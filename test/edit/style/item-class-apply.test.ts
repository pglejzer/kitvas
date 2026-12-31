// "This item" on a part of a row component that a list of another file draws (ADR 0072, the key
// from the page): `addItemClass` with the row the page told writes the row's modifier into the
// part's `className` as a chain through the component's props, a style in that scope nests the
// row's rule under the block, and the answer's inverse gives every file back byte for byte.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createDraft, type DraftStore } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import {
  type ApplyEditsDeps,
  applyEdits,
  type EditOp,
  type EditResult,
  sectionScss,
} from '../../../src/edit/index.ts';
import { PLUGIN_ROOT, type RowEvidence } from '../../../src/shared/index.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import { NOW, tempDrafts, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import { writeBuildIds } from '../../helpers/draft/parts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

const BASE = { id: 'kitvas-ui', version: '1.10.0', hash: 'b'.repeat(64) };
const LATER = new Date('2026-11-25T09:00:00.000Z');

/** Spelt apart, so no plain string here reads like a template's placeholder. */
const DOLLAR = '$';
const TICK = '`';

const LAYOUT = 'md/layout.md';
const ROSTER = 'src/tsx/sections/Roster.tsx';
const ROW_FILE = 'src/tsx/sections/roster/RosterRow.tsx';
const SHEET = 'src/scss/sections/roster.scss';
const FILES = [LAYOUT, ROSTER, ROW_FILE, SHEET];
const BADGE = 'sections/roster/RosterRow:li/span';
const ITEM = 'roster__badge--m-7';
const ROW: RowEvidence = {
  key: 'm-7',
  read: ['member', 'id'],
  caller: 'sections/Roster:ul/RosterRow',
};

const ROSTER_TSX = [
  "import { RosterRow } from './roster/RosterRow';",
  '',
  "const members = [{ id: 'm-1', name: 'Ada' }, { id: 'm-7', name: 'Lin' }];",
  '',
  'export function Roster() {',
  '  return (',
  '    <ul className="roster">',
  '      {members.map((m) => (',
  '        <RosterRow key={m.id} member={m} />',
  '      ))}',
  '    </ul>',
  '  );',
  '}',
  '',
].join('\n');

const rowTsx = (badge: string): string =>
  [
    'export function RosterRow({ member }: { member: { id: string; name: string } }) {',
    '  return (',
    '    <li className="roster__row">',
    `      <span${badge}>{member.name}</span>`,
    '    </li>',
    '  );',
    '}',
    '',
  ].join('\n');

const SCSS = ['.roster {', '  &__badge {', '    color: var(--kit-color-ink);', '  }', '}', ''].join(
  '\n',
);

const CLASSED = ' className="roster__badge"';
const WITH_ROW = ` className={${TICK}roster__badge roster__badge--${DOLLAR}{member.id}${TICK}}`;

async function setup(badge: string) {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'team', title: 'Team', kit: BASE, now: NOW });
  const files = {
    [LAYOUT]: '# Layout: Team\n\n## roster\nPurpose: List the team.\nComponents: Text\n',
    [ROSTER]: ROSTER_TSX,
    [ROW_FILE]: rowTsx(badge),
    [SHEET]: SCSS,
  };
  writeVersionFiles(store, 'team', 1, files);
  await writeBuildIds(store, 'team', 1, compiler, files);
  const deps: ApplyEditsDeps = {
    drafts: store,
    compiler,
    kits: builtinKits(),
    now: () => LATER,
    etag: etagOf,
    sectionScss: (slug, version, file) => sectionScss(store, slug, version, file),
  };
  return { store, deps };
}

const read = (store: DraftStore, version: number, file: string): string =>
  store.readText('team', `v${version}/${file}`) ?? '';

const request = (store: DraftStore, version: number, ops: EditOp[]) => ({
  slug: 'team',
  version,
  ops,
  etags: Object.fromEntries(
    FILES.flatMap((file): [string, string][] => {
      const text = store.readText('team', `v${version}/${file}`);
      return text === undefined ? [] : [[file, etagOf(text)]];
    }),
  ),
});

function applied(result: EditResult): Extract<EditResult, { outcome: 'applied' }> {
  assert.equal(result.outcome, 'applied', JSON.stringify(result));
  if (result.outcome !== 'applied') throw new Error('not applied');
  return result;
}

const rowClass = (row: RowEvidence = ROW, className = ITEM): EditOp => ({
  op: 'addItemClass',
  id: BADGE,
  path: [1],
  className,
  row,
});

const hide: EditOp = {
  op: 'setStyle',
  id: BADGE,
  className: ITEM,
  property: 'display',
  value: { raw: 'none', mark: false },
  before: null,
  newRule: true,
};

const HIDDEN =
  /^\.roster \{\n {2}&__badge \{\n[^}]*\}\n\n? {2}&__badge--m-7 \{\n {4}display: none;\n {2}\}\n\}\n$/;

test("this row writes the row's modifier into the part and hides it in the row's rule; undo gives both back", async () => {
  const { store, deps } = await setup(CLASSED);
  const done = applied(await applyEdits(deps, request(store, 1, [rowClass(), hide])));
  assert.equal(read(store, 2, ROW_FILE), rowTsx(WITH_ROW));
  assert.match(read(store, 2, SHEET), HIDDEN);
  assert.equal(read(store, 2, ROSTER), ROSTER_TSX);
  applied(await applyEdits(deps, request(store, 2, done.inverse)));
  assert.equal(read(store, 2, ROW_FILE), rowTsx(CLASSED));
  assert.equal(read(store, 2, SHEET), SCSS);
});

test('a second write for the row leaves the part alone', async () => {
  const { store, deps } = await setup(CLASSED);
  applied(await applyEdits(deps, request(store, 1, [rowClass(), hide])));
  const again = applied(await applyEdits(deps, request(store, 2, [rowClass()])));
  assert.deepEqual(again.etags, {});
  assert.equal(read(store, 2, ROW_FILE), rowTsx(WITH_ROW));
});

test('another class is a conflict, and a caller that draws another component is item-key', async () => {
  const { store, deps } = await setup(CLASSED);
  const other = await applyEdits(deps, request(store, 1, [rowClass(ROW, 'roster__badge--m-1')]));
  assert.equal(other.outcome, 'conflict', JSON.stringify(other));
  const elsewhere = { ...ROW, caller: 'sections/Roster:ul' };
  const refused = await applyEdits(deps, request(store, 1, [rowClass(elsewhere)]));
  assert.equal(refused.outcome, 'refused', JSON.stringify(refused));
  if (refused.outcome === 'refused') assert.equal(refused.refusals[0]?.reason, 'item-key');
  assert.equal(store.readText('team', `v2/${ROW_FILE}`), undefined);
});

test('a part with no class gets the class, then the row modifier, then the rule; undo gives both back', async () => {
  const { store, deps } = await setup('');
  const add: EditOp = { op: 'addClass', id: BADGE, className: 'roster__badge' };
  const done = applied(await applyEdits(deps, request(store, 1, [add, rowClass(), hide])));
  assert.equal(read(store, 2, ROW_FILE), rowTsx(WITH_ROW));
  assert.match(read(store, 2, SHEET), HIDDEN);
  applied(await applyEdits(deps, request(store, 2, done.inverse)));
  assert.equal(read(store, 2, ROW_FILE), rowTsx(''));
  assert.equal(read(store, 2, SHEET), SCSS);
});
