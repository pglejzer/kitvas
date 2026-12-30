// A `className` that is the name of a `const` of the same function is read through its value
// (ADR 0060): a list of classes with a first class gives that class as the style class, and a style
// edit writes its rule and leaves the TSX alone. A `let`, a parameter and an unknown name give none.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createDraft } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { inspectElement } from '../../../src/edit/app/inspect.ts';
import {
  type ApplyEditsDeps,
  applyEdits,
  plainValue,
  type SimpleOp,
} from '../../../src/edit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import { NOW, tempDrafts } from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';

const BASE = { id: 'kitvas-ui', version: '1.10.0', hash: 'b'.repeat(64) };
const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

const TSX_FILE = 'src/tsx/sections/Rows.tsx';
const SCSS_FILE = 'src/scss/sections/rows.scss';
const SCSS = '.rows {\n  display: grid;\n}\n\n.row {\n  display: block;\n}\n';
const ROW = 'sections/Rows:section/div';

/** A section whose row is `<div className={cls}>`, with `declaration` above its return. */
const rowsTsx = (declaration: string, params = '_props: { on: boolean }'): string =>
  [
    `export function Rows(${params}) {`,
    `  ${declaration}`,
    '  return (',
    '    <section className="rows">',
    '      <div className={cls}>Inbox</div>',
    '    </section>',
    '  );',
    '}',
    '',
  ].join('\n');

const LIST = "const cls = ['row', !on && 'row--unread'].filter(Boolean).join(' ');";

function setup(tsx: string) {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'shop', title: 'Shop', kit: BASE, now: NOW });
  const layout = '# Layout: Shop\n\n## rows\nPurpose: List rows.\nComponents: none\n';
  store.writeText('shop', 'v1/md/layout.md', layout);
  store.writeText('shop', `v1/${TSX_FILE}`, tsx);
  store.writeText('shop', `v1/${SCSS_FILE}`, SCSS);
  return store;
}

const styleClassOf = async (tsx: string) => {
  const drafts = setup(tsx);
  const view = await inspectElement(
    { drafts, kits: builtinKits(), compiler, etag: etagOf },
    'shop',
    ROW,
  );
  return view.styleClass;
};

test('a className that is a const holding a list of classes has its first class', async () => {
  assert.deepEqual(await styleClassOf(rowsTsx(LIST)), { className: 'row', exists: true });
});

test('a className that is a let, a parameter or an unknown name has no style class', async () => {
  const letList = LIST.replace('const', 'let');
  assert.equal(await styleClassOf(rowsTsx(letList)), null);
  assert.equal(await styleClassOf(rowsTsx('', '{ cls }: { cls: string }')), null);
  assert.equal(await styleClassOf(rowsTsx('')), null);
});

test('a style edit on that element writes the rule of its class and leaves the TSX as it is', async () => {
  const tsx = rowsTsx(LIST);
  const drafts = setup(tsx);
  const deps: ApplyEditsDeps = {
    drafts,
    kits: builtinKits(),
    compiler,
    now: () => NOW,
    etag: etagOf,
    sectionScss: (_slug, _version, file) => (file === TSX_FILE ? SCSS_FILE : null),
    beforeWrite: () => undefined,
  };
  const op: SimpleOp = {
    op: 'setStyle',
    id: ROW,
    className: 'row',
    property: 'display',
    value: plainValue('flex'),
    before: plainValue('block'),
    newRule: false,
  };
  const etags = {
    [TSX_FILE]: etagOf(tsx),
    [SCSS_FILE]: etagOf(SCSS),
  };
  const result = await applyEdits(deps, { slug: 'shop', version: 1, ops: [op], etags });
  assert.equal(result.outcome, 'applied');
  assert.equal(drafts.readText('shop', `v2/${SCSS_FILE}`), SCSS.replace('block', 'flex'));
  assert.equal(drafts.readText('shop', `v2/${TSX_FILE}`) ?? tsx, tsx);
});
