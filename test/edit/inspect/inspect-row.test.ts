// "This item" on a part of a row component that a list of another file draws (ADR 0072, the key
// from the page): the inspect asked with the row the page told reads the row's own class.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createDraft, type DraftStore } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { inspectElement } from '../../../src/edit/app/inspect.ts';
import { PLUGIN_ROOT, type RowEvidence } from '../../../src/shared/index.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import { NOW, tempDrafts } from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';

const BASE = { id: 'kitvas-ui', version: '1.10.0', hash: 'b'.repeat(64) };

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

function rosterFiles(badge: string): Record<string, string> {
  return {
    'md/layout.md': '# Layout: Team\n\n## roster\nPurpose: List the team.\nComponents: Text\n',
    'src/tsx/sections/Roster.tsx': [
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
    ].join('\n'),
    'src/tsx/sections/roster/RosterRow.tsx': rowTsx(badge),
    'src/scss/sections/roster.scss': [
      '.roster {',
      '  &__badge {',
      '    color: var(--kit-color-ink);',
      '  }',
      '',
      '  &__badge--m-7 {',
      '    display: none;',
      '  }',
      '}',
      '',
    ].join('\n'),
  };
}

const BADGE = 'sections/roster/RosterRow:li/span';
const ROW: RowEvidence = {
  key: 'm-7',
  read: ['member', 'id'],
  caller: 'sections/Roster:ul/RosterRow',
};

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

function draftWith(files: Record<string, string>): DraftStore {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'team', title: 'Team', kit: BASE, now: NOW });
  for (const [path, text] of Object.entries(files)) store.writeText('team', `v1/${path}`, text);
  return store;
}

const inspectRow = (drafts: DraftStore, row?: RowEvidence) =>
  inspectElement(
    { drafts, kits: builtinKits(), compiler, etag: etagOf },
    'team',
    BADGE,
    [1],
    'item',
    row,
  );

test("scope item with the page's row reads the row's own class", async () => {
  const badge = await inspectRow(draftWith(rosterFiles(' className="roster__badge"')), ROW);
  assert.deepEqual(badge.itemScope, {
    className: 'roster__badge--m-7',
    inTsx: false,
    path: [1],
    row: ROW,
  });
  assert.deepEqual(badge.styleClass, { className: 'roster__badge--m-7', exists: true });
  const display = badge.styles.display;
  assert.equal(display.kind === 'scss' ? display.className : null, 'roster__badge--m-7');
  assert.equal(display.kind === 'scss' ? display.value : null, 'none');
});

test('without the row, or with a caller that draws another component, the part has no item', async () => {
  const drafts = draftWith(rosterFiles(' className="roster__badge"'));
  assert.deepEqual((await inspectRow(drafts)).itemScope, { refused: 'not-list-item' });
  const elsewhere = { ...ROW, caller: 'sections/Roster:ul' };
  assert.deepEqual((await inspectRow(drafts, elsewhere)).itemScope, { refused: 'item-key' });
});

test('an element with no class answers the class it will get, not no-classname', async () => {
  const badge = await inspectRow(draftWith(rosterFiles('')), ROW);
  const scope = badge.itemScope;
  assert.ok(scope !== null && scope !== undefined && 'className' in scope, JSON.stringify(scope));
  assert.equal(scope.newClass === undefined, false);
  assert.equal(scope.className, `${scope.newClass}--m-7`);
  assert.equal(scope.inTsx, false);
});
