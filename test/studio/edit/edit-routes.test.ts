import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readOnlyReason } from '../../../client/studio/edit/style/ops.ts';
import { addVersion, createDraft, type DraftStore } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import type { EditDeps } from '../../../src/studio/api/edit/edit-routes.ts';
import type {
  EditEnd,
  EditOutcome,
  EditState,
  Inspect,
  OffKit,
  TextSource,
} from '../../../src/studio/api/edit/edit-schemas.ts';
import type { Structure } from '../../../src/studio/api/edit/structure-schemas.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import { NOW, tempDrafts, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import {
  CRM_FILE,
  CRM_SCSS,
  CRM_TSX,
  CUSTOMERS,
  CUSTOMERS_FILE,
  CUSTOMERS_TSX,
  PART_FILES,
  PART_SOURCES,
  TOTALS,
  TOTALS_FILE,
  TOTALS_SCSS,
  TOTALS_SHEET,
  TOTALS_TSX,
  writeBuildIds,
} from '../../helpers/draft/parts.ts';
import { call, studioOver } from '../../helpers/studio/studio.ts';

const BASE = { id: 'kitvas-ui', version: '1.10.0', hash: 'b'.repeat(64) };
const TSX_FILE = 'src/tsx/sections/Pricing.tsx';
const SCSS_FILE = 'src/scss/sections/pricing.scss';
const STACK = 'sections/Pricing:section/Stack';

const PRICING_TSX = [
  "import { Stack, Text } from '@kit';",
  '',
  'export function Pricing(_props: { state: string }) {',
  '  return (',
  '    <section className="pricing">',
  '      <Stack gap="12">',
  '        <Text>Plans</Text>',
  '      </Stack>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');
const PRICING_SCSS = '.pricing {\n  margin: 13px; /* off-kit */\n}\n';
const LAYOUT = '# Layout: Shop\n\n## pricing\nPurpose: Show the plans.\nComponents: Stack, Text\n';

type Problem = { code: string; errors?: { pointer: string; detail: string }[] };
type Written = { slug: string; version: number; etags: Record<string, string>; tab?: string };

const json = <T>(text: string): T => JSON.parse(text) as T;

/** The `shop` draft on the kitvas UI kit with one section, `pricing`. */
function pricingDrafts(): DraftStore {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'shop', title: 'Shop', kit: BASE, now: NOW });
  store.writeText('shop', 'v1/md/layout.md', LAYOUT);
  store.writeText('shop', `v1/${TSX_FILE}`, PRICING_TSX);
  store.writeText('shop', `v1/${SCSS_FILE}`, PRICING_SCSS);
  return store;
}

/** A studio over `drafts` (the pricing draft) and the real compiler; the hooks are recorded. */
async function editStudio(withEditor = true, drafts = pricingDrafts()) {
  const before: Written[] = [];
  const after: Written[] = [];
  const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
  const edit: EditDeps = {
    compiler,
    // The studio stops esbuild when it closes.
    dispose: () => compiler.dispose(),
    beforeWrite: (slug, version, etags, tab) => {
      before.push({ slug, version, etags, ...(tab === undefined ? {} : { tab }) });
    },
    afterWrite: (slug, version, etags) => {
      after.push({ slug, version, etags });
    },
  };
  const { studio, errors } = await studioOver(drafts, {}, withEditor ? { edit } : {});
  const auth = { authorization: `Bearer ${studio.token}` };
  const write = { ...auth, origin: studio.url, 'content-type': 'application/json' };
  const get = (path: string) => call(studio.port, { path, headers: auth });
  const post = (path: string, body: unknown, headers: Record<string, string> = write) =>
    call(studio.port, { method: 'POST', path, headers, body: JSON.stringify(body) });
  return { drafts, studio, errors, before, after, auth, get, post, compiler };
}

/** `gap` of the Stack from `from` to `to`. */
const setGap = (to: string, from: string) => ({
  op: 'setProp',
  id: STACK,
  name: 'gap',
  value: { kind: 'string', value: to },
  before: { kind: 'string', value: from },
  after: null,
});

const EDITS = '/api/v1/drafts/shop/edits';

test("the edit state names the version, the session, the files' ETags and the tokens", async () => {
  const { studio, errors, get } = await editStudio();
  try {
    const answer = await get(EDITS);
    assert.equal(answer.status, 200, answer.text);
    const state = json<EditState>(answer.text);
    assert.equal(state.slug, 'shop');
    assert.equal(state.version, 1);
    assert.equal(state.session, null);
    assert.equal(state.format, 'scss');
    assert.deepEqual(state.etags, {
      [SCSS_FILE]: etagOf(PRICING_SCSS),
      [TSX_FILE]: etagOf(PRICING_TSX),
    });
    assert.deepEqual(state.things, [], 'no board file');
    assert.deepEqual(
      state.tokens.find((token) => token.var === '--kit-space-12'),
      // `added`: the kit's own token, not one the project added (plan 25, C8).
      { var: '--kit-space-12', path: 'space.12', type: 'dimension', css: '12px', added: false },
    );
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('inspect answers one element as written; an id that names no element is refused', async () => {
  const { studio, errors, get } = await editStudio();
  try {
    const answer = await get(`/api/v1/drafts/shop/inspect?id=${encodeURIComponent(STACK)}`);
    assert.equal(answer.status, 200, answer.text);
    const stack = json<Inspect>(answer.text);
    assert.equal(stack.tag, 'Stack');
    assert.equal(stack.file, TSX_FILE);
    assert.equal(stack.etag, etagOf(PRICING_TSX));
    assert.deepEqual(stack.styles.gap, { kind: 'prop', prop: 'gap' });
    for (const query of ['', '?id=', '?id=nope', `?id=${encodeURIComponent('../x:div')}`]) {
      const bad = await get(`/api/v1/drafts/shop/inspect${query}`);
      assert.equal(bad.status, 400, query);
      assert.equal(json<Problem>(bad.text).code, 'REQUEST_INVALID', query);
    }
    const gone = await get(`/api/v1/drafts/shop/inspect?id=${encodeURIComponent(`${STACK}/Grid`)}`);
    assert.equal(gone.status, 404);
    assert.equal(json<Problem>(gone.text).code, 'EDIT_ELEMENT_NOT_FOUND');
    // A copy's path is numbers with commas (ADR 0065); an element in no list answers no list.
    const one = `/api/v1/drafts/shop/inspect?id=${encodeURIComponent(STACK)}`;
    for (const path of ['', '0', '0,2']) {
      const copy = await get(`${one}&path=${path}`);
      assert.equal(copy.status, 200, path);
      assert.equal(json<Inspect>(copy.text).list ?? null, null, path);
    }
    for (const path of ['a', '0,', '-1', '0;1', '0,1,2,3,4,5,6,7,8']) {
      const bad = await get(`${one}&path=${encodeURIComponent(path)}`);
      assert.equal(bad.status, 400, path);
    }
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('scope without a path is refused', async () => {
  const { studio, errors, get } = await editStudio();
  try {
    const one = `/api/v1/drafts/shop/inspect?id=${encodeURIComponent(STACK)}`;
    // ADR 0072: the copy names the item, so `scope=item` needs a `path`; no other scope is known.
    for (const query of ['&scope=item', '&scope=all&path=0', '&scope=']) {
      const bad = await get(`${one}${query}`);
      assert.equal(bad.status, 400, query);
      assert.equal(json<Problem>(bad.text).code, 'REQUEST_INVALID', query);
    }
    // With a path the answer says why the Stack, in no list, has no item of its own.
    const asked = await get(`${one}&scope=item&path=`);
    assert.equal(asked.status, 200, asked.text);
    assert.deepEqual(json<Inspect>(asked.text).itemScope, { refused: 'not-list-item' });
    assert.equal(json<Inspect>((await get(one)).text).itemScope, null);
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('the first edit starts a version, the next goes into it, and saving ends it', async () => {
  const { drafts, studio, errors, before, after, get, post } = await editStudio();
  try {
    const first = await post(EDITS, {
      version: 1,
      ops: [setGap('16', '12')],
      etags: { [TSX_FILE]: etagOf(PRICING_TSX) },
    });
    assert.equal(first.status, 200, first.text);
    const v2 = drafts.readText('shop', `v2/${TSX_FILE}`) ?? '';
    assert.equal(v2, PRICING_TSX.replace('gap="12"', 'gap="16"'));
    assert.equal(drafts.readText('shop', `v1/${TSX_FILE}`), PRICING_TSX, 'v1 is kept');
    const etags = { [TSX_FILE]: etagOf(v2) };
    assert.deepEqual(json<EditOutcome>(first.text), {
      outcome: 'applied',
      version: 2,
      started: true,
      etags,
      merged: false,
      // Spec 4b: the exact inverse, and no renames for a prop edit.
      inverse: [
        {
          op: 'setProp',
          id: STACK,
          name: 'gap',
          value: { kind: 'string', value: '12' },
          before: { kind: 'string', value: '16' },
          after: null,
        },
      ],
      renames: {},
      created: [],
      dropped: [],
      // Spec 4c: the code findings of the files it wrote; the Stack and the Text are the kit's.
      live: [],
    });
    // The live loop hears of the write after it with the ETags it made, and before it also of
    // the files the new version copied, so none of them is taken for someone else's change.
    assert.deepEqual(after, [{ slug: 'shop', version: 2, etags }]);
    assert.deepEqual(before, [
      { slug: 'shop', version: 2, etags: { ...etags, [SCSS_FILE]: etagOf(PRICING_SCSS) } },
    ]);

    const open = json<EditState>((await get(EDITS)).text);
    assert.equal(open.version, 2);
    assert.equal(open.session?.version, 2);

    const second = await post(EDITS, { version: 2, ops: [setGap('24', '16')], etags });
    assert.equal(second.status, 200, second.text);
    const outcome = json<EditOutcome>(second.text);
    assert.equal(outcome.outcome, 'applied');
    assert.equal(outcome.version, 2);
    assert.equal(outcome.outcome === 'applied' && outcome.started, false);
    assert.match(drafts.readText('shop', `v2/${TSX_FILE}`) ?? '', /<Stack gap="24">/);
    assert.equal(drafts.exists('shop', 'v3'), false);
    // A later edit names only the file it writes.
    assert.deepEqual(Object.keys(before[1]?.etags ?? {}), [TSX_FILE]);

    const ended = await post(`${EDITS}/end`, {});
    assert.equal(ended.status, 200, ended.text);
    assert.deepEqual(json<EditEnd>(ended.text), { version: 2, ended: true });
    assert.equal(json<EditState>((await get(EDITS)).text).session, null);
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('the tab of a request reaches `beforeWrite`', async () => {
  const { drafts, studio, errors, before, post } = await editStudio();
  try {
    const first = {
      version: 1,
      ops: [setGap('16', '12')],
      etags: { [TSX_FILE]: etagOf(PRICING_TSX) },
    };
    // An id that is no tab's is refused before anything is written.
    for (const tab of ['short', 'tab 12345678', 'x'.repeat(41), 7]) {
      const bad = await post(EDITS, { ...first, tab });
      assert.equal(bad.status, 422, String(tab));
      assert.equal(json<Problem>(bad.text).code, 'BODY_INVALID', String(tab));
    }
    assert.equal(drafts.exists('shop', 'v2'), false, 'nothing was written');
    const mine = await post(EDITS, { ...first, tab: 'tab-12345678' });
    assert.equal(mine.status, 200, mine.text);
    assert.equal(json<EditOutcome>(mine.text).outcome, 'applied', mine.text);
    // A request that names no tab is still the editor's write, with none.
    const etags = { [TSX_FILE]: etagOf(drafts.readText('shop', `v2/${TSX_FILE}`) ?? '') };
    const none = await post(EDITS, { version: 2, ops: [setGap('24', '16')], etags });
    assert.equal(json<EditOutcome>(none.text).outcome, 'applied', none.text);
    assert.deepEqual(
      before.map((written) => written.tab),
      ['tab-12345678', undefined],
    );
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test("a kit component dropped on the board is applied and the board file's ETag comes back", async () => {
  const { drafts, studio, errors, get, post } = await editStudio();
  try {
    const answer = await post(EDITS, {
      version: 1,
      ops: [
        { op: 'addThing', name: 'Button1', x: 600, y: 40, box: 320, card: 390 },
        {
          op: 'insertElement',
          anchor: 'board/Button1:div',
          place: 'first',
          source: '<Button>Save</Button>',
        },
      ],
      etags: {},
    });
    assert.equal(answer.status, 200, answer.text);
    const outcome = json<EditOutcome>(answer.text);
    assert.equal(outcome.outcome, 'applied', answer.text);
    const board = drafts.readText('shop', 'v2/board/things.json') ?? '';
    assert.equal(
      outcome.outcome === 'applied' && outcome.etags['board/things.json'],
      etagOf(board),
    );
    assert.match(
      drafts.readText('shop', 'v2/src/tsx/board/Button1.tsx') ?? '',
      /<Button>Save<\/Button>/,
    );
    // The edit state names it too, so the board knows an undo that brings the file back, and
    // answers the things under that ETag, so a page follows a board another writer changed.
    const state = json<EditState>((await get(EDITS)).text);
    assert.equal(state.etags['board/things.json'], etagOf(board));
    assert.deepEqual(
      state.things.map((thing) => thing.name),
      ['Button1'],
    );
    assert.deepEqual(errors, []);
  } finally {
    await studio.close();
  }
});

test('an applied edit answers the worded code findings of the files it wrote', async () => {
  const { studio, errors, post } = await editStudio();
  try {
    const section = 'sections/Pricing:section';
    const answer = await post(EDITS, {
      version: 1,
      ops: [
        {
          op: 'setStyle',
          id: section,
          className: 'pricing',
          property: 'color',
          value: { raw: '#ff0000' },
          before: null,
          newRule: false,
        },
      ],
      etags: { [TSX_FILE]: etagOf(PRICING_TSX), [SCSS_FILE]: etagOf(PRICING_SCSS) },
    });
    assert.equal(answer.status, 200, answer.text);
    const outcome = json<EditOutcome>(answer.text);
    assert.equal(outcome.outcome, 'applied');
    const live = outcome.outcome === 'applied' ? (outcome.live ?? []) : [];
    // The sheet's 13px margin is off the kit's scale; the new colour is typed by hand. Both sit in
    // the rule of the class the edit wrote, so they are about its element.
    assert.deepEqual(
      live.map(({ rule, severity, file, element }) => ({ rule, severity, file, element })),
      [
        { rule: 'ds/raw-size', severity: 'review', file: SCSS_FILE, element: section },
        { rule: 'ds/raw-color', severity: 'fix', file: SCSS_FILE, element: section },
      ],
    );
    for (const finding of live) {
      assert.ok(finding.line > 1, finding.message);
      assert.ok(!finding.message.startsWith('checkRule.'), 'worded, not a key');
    }
    assert.match(live[1]?.message ?? '', /#ff0000/);
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('a refused edit answers no live findings', async () => {
  const { studio, post } = await editStudio();
  try {
    const answer = await post(EDITS, {
      version: 1,
      ops: [{ ...setGap('16', '12'), id: `${STACK}/Grid` }],
      etags: { [TSX_FILE]: etagOf(PRICING_TSX) },
    });
    assert.equal(answer.status, 200, answer.text);
    const outcome = json<Record<string, unknown>>(answer.text);
    assert.notEqual(outcome.outcome, 'applied');
    assert.equal('live' in outcome, false);
  } finally {
    await studio.close();
  }
});

test('Undo save reopens the ended session only while its version is the latest', async () => {
  const { drafts, studio, errors, get, post, auth } = await editStudio();
  try {
    const etags = { [TSX_FILE]: etagOf(PRICING_TSX) };
    assert.equal((await post(EDITS, { version: 1, ops: [setGap('16', '12')], etags })).status, 200);
    const session = json<EditState>((await get(EDITS)).text).session;
    assert.ok(session);
    // Still open: nothing to reopen.
    const open = await post(`${EDITS}/reopen`, session);
    assert.equal(open.status, 409);
    assert.equal(json<Problem>(open.text).code, 'EDIT_SESSION_TAKEN');

    await post(`${EDITS}/end`, {});
    assert.equal(json<EditState>((await get(EDITS)).text).session, null);
    const back = await post(`${EDITS}/reopen`, session);
    assert.equal(back.status, 200, back.text);
    assert.deepEqual(json<{ version: number; reopened: boolean }>(back.text), {
      version: 2,
      reopened: true,
    });
    assert.deepEqual(json<EditState>((await get(EDITS)).text).session, session);

    // Another version, started by anyone, ends the chance.
    await post(`${EDITS}/end`, {});
    addVersion(drafts, 'shop', NOW);
    const late = await post(`${EDITS}/reopen`, session);
    assert.equal(late.status, 409);

    const noOrigin = { ...auth, 'content-type': 'application/json' };
    assert.equal((await post(`${EDITS}/reopen`, session, noOrigin)).status, 403);
    const bad = await post(`${EDITS}/reopen`, { version: 0, startedAt: '' });
    assert.equal(bad.status, 422);
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('an edit of a version that is no longer the latest is refused as stale', async () => {
  const { studio, post } = await editStudio();
  try {
    const etags = { [TSX_FILE]: etagOf(PRICING_TSX) };
    const first = await post(EDITS, { version: 1, ops: [setGap('16', '12')], etags });
    assert.equal(first.status, 200, first.text);
    const stale = await post(EDITS, { version: 1, ops: [setGap('24', '16')], etags });
    assert.equal(stale.status, 409);
    assert.equal(json<Problem>(stale.text).code, 'EDIT_STALE_VERSION');
  } finally {
    await studio.close();
  }
});

test("a write without the studio's Origin is refused, and so is an op on no source file", async () => {
  const { drafts, studio, auth, post } = await editStudio();
  try {
    const noOrigin = { ...auth, 'content-type': 'application/json' };
    const edit = { version: 1, ops: [setGap('16', '12')], etags: {} };
    assert.equal((await post(EDITS, edit, noOrigin)).status, 403);
    assert.equal((await post(`${EDITS}/end`, {}, noOrigin)).status, 403);
    const outside = await post(EDITS, {
      ...edit,
      ops: [{ ...setGap('16', '12'), id: '../x:div' }],
    });
    assert.equal(outside.status, 422);
    const problem = json<Problem>(outside.text);
    assert.equal(problem.code, 'BODY_INVALID');
    assert.equal(problem.errors?.[0]?.pointer, '/ops/0/id');
    assert.equal(drafts.exists('shop', 'v2'), false, 'nothing was written');
  } finally {
    await studio.close();
  }
});

test('the off-kit values of the latest version are listed', async () => {
  const { studio, errors, get } = await editStudio();
  try {
    const answer = await get('/api/v1/drafts/shop/off-kit');
    assert.equal(answer.status, 200, answer.text);
    const offKit = json<OffKit>(answer.text);
    assert.equal(offKit.version, 1);
    assert.deepEqual(
      offKit.items.map(({ file, className, property, value }) => ({
        file,
        className,
        property,
        value,
      })),
      [{ file: SCSS_FILE, className: 'pricing', property: 'margin', value: '13px' }],
    );
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('the API document lists the five edit routes', async () => {
  const { studio, get } = await editStudio();
  try {
    type Doc = { paths: Record<string, Record<string, { operationId: string }>> };
    const { paths } = json<Doc>((await get('/api/v1/openapi.json')).text);
    const base = '/api/v1/drafts/{slug}';
    assert.equal(paths[`${base}/edits`]?.get?.operationId, 'getEditState');
    assert.equal(paths[`${base}/edits`]?.post?.operationId, 'applyEdits');
    assert.equal(paths[`${base}/inspect`]?.get?.operationId, 'inspectElement');
    assert.equal(paths[`${base}/edits/end`]?.post?.operationId, 'endEditSession');
    assert.equal(paths[`${base}/edits/reopen`]?.post?.operationId, 'reopenEditSession');
    assert.equal(paths[`${base}/off-kit`]?.get?.operationId, 'listOffKit');
    assert.equal(paths[`${base}/text-source`]?.get?.operationId, 'checkTextSource');
  } finally {
    await studio.close();
  }
});

/** The pricing section with its plans in a `.map`, each name in a condition (ADR 0060). */
const LISTED_TSX = [
  "import { Stack, Text } from '@kit';",
  '',
  "const plans = [{ name: 'Free' }, { name: 'Pro' }];",
  '',
  'export function Pricing(_props: { state: string }) {',
  '  return (',
  '    <section className="pricing">',
  '      <Stack gap="12">',
  '        {plans.map((plan) => (',
  "          <Text key={plan.name}>{plan.name === 'Pro' ? 'Pro plan' : plan.name}</Text>",
  '        ))}',
  '      </Stack>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

test('text-source says whether one literal renders the text a copy shows', async () => {
  const { drafts, studio, errors, get } = await editStudio();
  drafts.writeText('shop', `v1/${TSX_FILE}`, LISTED_TSX);
  const id = encodeURIComponent(`${STACK}/Text`);
  const ask = async (query: string) => {
    const answer = await get(`/api/v1/drafts/shop/text-source?id=${id}&${query}`);
    assert.equal(answer.status, 200, answer.text);
    return json<TextSource>(answer.text).reason;
  };
  try {
    assert.equal(await ask('text=Pro%20plan&path=1'), null);
    assert.equal(await ask('text=Free&path=0'), null);
    assert.equal(await ask('text=Free&path=1'), 'computed');
    assert.equal(await ask('text=Free&path=0,1'), 'not-found');
    // The inspect answer names the list root the frame counts the copies by.
    const inspected = await get(`/api/v1/drafts/shop/inspect?id=${id}`);
    assert.deepEqual(json<Inspect>(inspected.text).expression, { roots: [`${STACK}/Text`] });
    // No path, no text, a path that is no list of places, no id.
    const queries = [`id=${id}&text=Free`, `id=${id}&path=0`, `id=${id}&text=a&path=x`];
    for (const query of [...queries, 'text=a&path=']) {
      const bad = await get(`/api/v1/drafts/shop/text-source?${query}`);
      assert.equal(bad.status, 400, query);
      assert.equal(json<Problem>(bad.text).code, 'REQUEST_INVALID', query);
    }
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('a studio started without the editor still answers the state, but not inspect', async () => {
  const { studio, get } = await editStudio(false);
  try {
    assert.equal((await get(EDITS)).status, 200);
    const inspect = await get(`/api/v1/drafts/shop/inspect?id=${encodeURIComponent(STACK)}`);
    assert.equal(inspect.status, 500);
    assert.equal(json<Problem>(inspect.text).code, 'INTERNAL');
  } finally {
    await studio.close();
  }
});

test('the edit state says why the last build was refused, and nothing once none was', async () => {
  const reasons = new Map([['shop', 'Kit "acme" failed its last check.']]);
  const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
  const edit: EditDeps = {
    compiler,
    dispose: () => compiler.dispose(),
    refused: (slug) => reasons.get(slug),
  };
  const { studio } = await studioOver(pricingDrafts(), {}, { edit });
  const get = (path: string) =>
    call(studio.port, { path, headers: { authorization: `Bearer ${studio.token}` } });
  try {
    const refused = json<EditState>((await get(EDITS)).text);
    assert.equal(refused.reason, 'Kit "acme" failed its last check.');
    reasons.clear();
    assert.equal('reason' in json<EditState>((await get(EDITS)).text), false);
  } finally {
    await studio.close();
  }
});

// ---- Part files ------------------------------------------------------------------------

/** A studio over the parts draft on the kitvas UI kit, with the ids its build wrote. */
async function partStudio() {
  const { store } = tempDrafts();
  createDraft(store, { slug: 'shop', title: 'Shop', kit: BASE, now: NOW });
  writeVersionFiles(store, 'shop', 1, PART_FILES);
  const opened = await editStudio(true, store);
  await writeBuildIds(store, 'shop', 1, opened.compiler, PART_FILES);
  return opened;
}

const inspectOf = (id: string) => `/api/v1/drafts/shop/inspect?id=${encodeURIComponent(id)}`;

test('a part file is a source file: the state and the structure name it once, by one ETag', async () => {
  const { studio, errors, get } = await partStudio();
  try {
    const state = json<EditState>((await get(EDITS)).text);
    assert.deepEqual(
      state.etags,
      Object.fromEntries(PART_SOURCES.map((file) => [file, etagOf(PART_FILES[file] ?? '')])),
    );
    const answer = await get('/api/v1/drafts/shop/structure');
    assert.equal(answer.status, 200, answer.text);
    const structure = json<Structure>(answer.text);
    assert.deepEqual(structure.etags, state.etags);
    // The part both sections render is read once, from its own file.
    assert.deepEqual(
      structure.elements.filter((entry) => entry.id === TOTALS).map((entry) => entry.file),
      [TOTALS_FILE],
    );
    // An element of a part moves as an element of a section does.
    const button = structure.elements.find((entry) => entry.id === `${CUSTOMERS}/Button`);
    assert.equal(button?.file, CUSTOMERS_FILE);
    assert.equal(button?.movable, null);
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('a move and a text edit inside a part file are written to that file', async () => {
  const { drafts, studio, errors, before, get, post } = await partStudio();
  try {
    const { etags } = json<EditState>((await get(EDITS)).text);
    const answer = await post(EDITS, {
      version: 1,
      ops: [
        {
          op: 'moveElement',
          id: `${CUSTOMERS}/Button`,
          anchor: `${CUSTOMERS}/Text`,
          place: 'before',
        },
        { op: 'setText', id: `${CUSTOMERS}/Text`, value: 'Clients', before: 'Customers' },
      ],
      etags: { [CUSTOMERS_FILE]: etags[CUSTOMERS_FILE] },
    });
    assert.equal(answer.status, 200, answer.text);
    const outcome = json<EditOutcome>(answer.text);
    assert.equal(outcome.outcome, 'applied', answer.text);
    const written = drafts.readText('shop', `v2/${CUSTOMERS_FILE}`) ?? '';
    assert.match(written, /<Button>New customer<\/Button>\s*<Text>Clients<\/Text>/);
    assert.deepEqual(outcome.outcome === 'applied' ? outcome.etags : {}, {
      [CUSTOMERS_FILE]: etagOf(written),
    });
    assert.equal(drafts.readText('shop', `v2/${CRM_FILE}`), CRM_TSX, 'the section is as it was');
    // The edit started v2, which has no build yet: the watcher still expects each part it copied.
    assert.equal(before[0]?.etags[TOTALS_FILE], etagOf(TOTALS_TSX));
    assert.equal(before[0]?.etags[TOTALS_SCSS], etagOf(TOTALS_SHEET));
    // The state of v2 names the part as it is now, so the next edit has its ETag.
    const next = json<EditState>((await get(EDITS)).text);
    assert.equal(next.version, 2);
    assert.equal(next.etags[CUSTOMERS_FILE], etagOf(written));
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test('a part two sections import, changed on disk while the editor holds it, answers the conflict a section file gets', async () => {
  const { drafts, studio, errors, get, post } = await partStudio();
  try {
    const { etags } = json<EditState>((await get(EDITS)).text);
    assert.equal(etags[TOTALS_FILE], etagOf(TOTALS_TSX));
    // Someone else changes the part the editor holds.
    const changed = TOTALS_TSX.replace('12 open', '14 open');
    drafts.writeText('shop', `v1/${TOTALS_FILE}`, changed);
    const answer = await post(EDITS, {
      version: 1,
      ops: [{ op: 'setText', id: `${TOTALS}/Text`, value: '20 open', before: '12 open' }],
      etags: { [TOTALS_FILE]: etags[TOTALS_FILE] },
    });
    assert.equal(answer.status, 200, answer.text);
    assert.deepEqual(json<EditOutcome>(answer.text), {
      outcome: 'conflict',
      version: 1,
      index: 0,
      reason: 'changed',
      file: TOTALS_FILE,
      text: changed,
      etag: etagOf(changed),
    });
    assert.equal(drafts.exists('shop', 'v2'), false, 'nothing was written');
    // One ETag for the file, the one of its text now, whichever section renders it.
    const next = json<EditState>((await get(EDITS)).text);
    assert.equal(next.etags[TOTALS_FILE], etagOf(changed));
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});

test("an element in a part file has a place to write a style: the part's own sheet, else its section's", async () => {
  const { drafts, studio, errors, get, post } = await partStudio();
  try {
    const customers = json<Inspect>((await get(inspectOf(CUSTOMERS))).text);
    assert.equal(customers.scss?.file, CRM_SCSS);
    assert.equal(customers.scss?.rule, false, 'no rule of the part in the sheet yet');
    assert.equal(readOnlyReason(customers, 'padding', 'scss'), null);
    const totals = json<Inspect>((await get(inspectOf(TOTALS))).text);
    assert.equal(totals.scss?.file, TOTALS_SCSS);
    assert.deepEqual(totals.scss?.declarations, [
      { property: 'gap', value: 'var(--kit-space-8)', offKit: false },
    ]);
    const answer = await post(EDITS, {
      version: 1,
      ops: [
        {
          op: 'setStyle',
          id: CUSTOMERS,
          className: 'customers',
          property: 'padding',
          value: { token: '--kit-space-12' },
          before: null,
          newRule: true,
        },
      ],
      etags: { [CUSTOMERS_FILE]: customers.etag, [CRM_SCSS]: customers.scss?.etag },
    });
    assert.equal(answer.status, 200, answer.text);
    assert.equal(json<EditOutcome>(answer.text).outcome, 'applied', answer.text);
    assert.match(
      drafts.readText('shop', `v2/${CRM_SCSS}`) ?? '',
      /\.customers \{\s*padding: var\(--kit-space-12\);/,
    );
    // Its class was there, so the TSX is as it was.
    assert.equal(drafts.readText('shop', `v2/${CUSTOMERS_FILE}`), CUSTOMERS_TSX);
  } finally {
    await studio.close();
  }
  assert.deepEqual(errors, []);
});
