import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { writeView } from '../../../../src/drafts/index.ts';
import type {
  ChangeEvent,
  RequestKit,
} from '../../../../src/studio/api/requests/change-schemas.ts';
import type {
  RequestContext,
  Requests,
} from '../../../../src/studio/api/requests/request-schemas.ts';
import { readRequests } from '../../../../src/studio/requests/request-file.ts';
import { NOW } from '../../../helpers/draft/drafts.ts';
import { type EventStream, openEvents } from '../../../helpers/studio/events.ts';
import {
  json,
  messageStudio,
  PRICING,
  SCSS_FILE,
  SHEET,
  TEXT,
  TSX_FILE,
  textChange,
} from '../../../helpers/studio/message-studio.ts';

const TAB = 'a'.repeat(32);
const withText = (text: string): string => PRICING.replace('Plans', () => text);

type Studio = Awaited<ReturnType<typeof messageStudio>>;

/** Runs `body` over a fresh studio, and holds it to no unexpected error. */
async function over(body: (studio: Studio) => Promise<void>): Promise<void> {
  const one = await messageStudio();
  try {
    await body(one);
  } finally {
    await one.studio.close();
  }
  assert.deepEqual(one.errors, []);
}

/** The next `change` event; the events of other kinds before it are passed over. */
async function nextChange(stream: EventStream): Promise<ChangeEvent> {
  for (;;) {
    const heard = await stream.next();
    if (heard.event === 'change') return json<ChangeEvent>(heard.data);
  }
}

test('a change is written as an edit and told to the pages; the next is of the same step', () =>
  over(async (one) => {
    const id = await one.taken();
    const stream = await openEvents(one.studio.port, one.auth);
    const change = textChange('Our plans');
    assert.deepEqual(await one.change(id, change), { applied: true, reason: null, findings: [] });
    assert.equal(one.version(), 2);
    assert.equal(one.text(), withText('Our plans'));
    const made = await nextChange(stream);
    assert.deepEqual(
      [made.slug, made.request, made.tab, made.undo, made.first],
      ['shop', id, null, false, true],
    );
    assert.deepEqual(made.ops, [{ op: 'patch', ...change.files[0] }]);
    assert.deepEqual([made.outcome.outcome, made.outcome.version], ['applied', 2]);
    assert.deepEqual(Object.keys(made.outcome.etags), [TSX_FILE]);
    assert.equal((await one.change(id, textChange('All plans', 'Our plans'))).applied, true);
    assert.equal((await nextChange(stream)).first, false);
    stream.close();
  }));

test('a change that cannot be made says why and writes nothing', () =>
  over(async (one) => {
    const id = await one.taken();
    const refuses = async (body: unknown, reason: RegExp) => {
      const answer = await one.change(id, body);
      assert.equal(answer.applied, false);
      assert.match(answer.reason ?? '', reason);
    };
    const hunk = (find: string, replace: string, file = TSX_FILE) => ({
      files: [{ file, hunks: [{ find, replace }] }],
    });
    await refuses(hunk('a', 'b', 'src/tsx/index.tsx'), /index\.tsx is not one of the files/);
    await refuses(textChange('Ours', 'Nowhere'), /exactly once/);
    await refuses(hunk('</Stack>', ''), /would not compile/);
    await refuses(
      hunk("from '@kit';", "from '@kit';\nimport { other } from 'other-lib';"),
      /"other-lib" is not the kit/,
    );
    const gone = { element: 'sections/Pricing:section/Gone', to: { draft: 'shop' } };
    await refuses({ ...textChange('Ours'), links: [gone] }, /That link is not valid/);
    const route = { flow: 'none', path: '/x', to: { draft: 'shop' } };
    await refuses({ routes: [route] }, /There is no flow "none"/);
    const lock = { id: TEXT, file: TSX_FILE, text: '<Text>Plans</Text>', version: 1 };
    writeView(one.drafts, 'shop', {
      schemaVersion: 1,
      locked: [{ ...lock, at: NOW.toISOString() }],
      hidden: [],
      version: 1,
    });
    await refuses(textChange('Ours'), /Stack\/Text: The person locked this element/);
    assert.equal(one.version(), 1);
    assert.equal(one.text(), PRICING);
    // What is around the locked element may change.
    assert.equal((await one.change(id, hunk('gap="12"', 'gap="16"'))).applied, true);
  }));

// Failed: the links or flows that did not read were replaced by the change's own.
test('a change of links or addresses whose file does not read is refused before anything is written', () =>
  over(async (one) => {
    const conflict = '<<<<<<< ours\n';
    const flows = join(one.project, '.kitvas', 'flows.json');
    one.drafts.writeText('shop', 'links.json', conflict);
    writeFileSync(flows, conflict);
    const id = await one.taken();
    const to = { draft: 'shop' };
    for (const [part, file] of [
      [{ links: [{ element: TEXT, to }] }, /links\.json/],
      [{ routes: [{ flow: 'buy', path: '/x', to }] }, /flows\.json/],
    ] as const) {
      const answer = await one.change(id, { ...textChange('Ours'), ...part });
      assert.equal(answer.applied, false);
      assert.match(answer.reason ?? '', file);
    }
    assert.equal(one.version(), 1);
    assert.equal(one.text(), PRICING);
    assert.equal(one.drafts.readText('shop', 'links.json'), conflict);
    assert.equal(readFileSync(flows, 'utf8'), conflict);
  }));

test('a change answers the problems it brought, and only those', () =>
  over(async (one) => {
    const id = await one.taken();
    const sheet = (find: string, replace: string) => ({
      files: [{ file: SCSS_FILE, hunks: [{ find, replace }] }],
    });
    const red = await one.change(id, sheet('margin: 0;', 'margin: 0;\n  color: #ff0000;'));
    assert.deepEqual(
      red.findings.map(({ rule, width }) => ({ rule, width })),
      [{ rule: 'ds/raw-color', width: null }],
    );
    const again = await one.change(id, sheet('margin: 0;', 'margin: auto;'));
    assert.deepEqual(again, { applied: true, reason: null, findings: [] });
  }));

test('what the page that asked measured comes with the answer', () =>
  over(async (one) => {
    const id = await one.taken({ tab: TAB });
    const stream = await openEvents(one.studio.port, one.auth);
    const answer = one.change(id, textChange('Our plans'));
    assert.equal((await nextChange(stream)).tab, TAB);
    stream.close();
    const wide = { rule: 'ui/overflow', message: 'Too wide.', element: TEXT, width: 390 };
    const told = await one.post(`/api/v1/requests/${id}/measured`, { findings: [wide] });
    assert.equal(told.status, 200, told.text);
    assert.deepEqual((await answer).findings, [wide]);
    const listed = json<Requests>((await one.get('/api/v1/drafts/shop/requests')).text);
    assert.deepEqual(listed.requests[0]?.steps, ['changing', 'checking']);
  }));

test('two changes at the same moment are both written', () =>
  over(async (one) => {
    const id = await one.taken();
    const gap = { file: TSX_FILE, hunks: [{ find: 'gap="12"', replace: 'gap="16"' }] };
    const answers = await Promise.all([
      one.change(id, textChange('Our plans')),
      one.change(id, { files: [gap] }),
    ]);
    assert.deepEqual(
      answers.map((answer) => answer.applied),
      [true, true],
    );
    const both = withText('Our plans').replace('gap="12"', () => 'gap="16"');
    assert.equal(one.text(), both);
  }));

test('two changes sent together each get what the page measured of their own', () =>
  over(async (one) => {
    const id = await one.taken({ tab: TAB });
    const stream = await openEvents(one.studio.port, one.auth);
    const gap = { file: TSX_FILE, hunks: [{ find: 'gap="12"', replace: 'gap="16"' }] };
    const answers = [one.change(id, textChange('Our plans')), one.change(id, { files: [gap] })];
    for (const message of ['First.', 'Second.']) {
      await nextChange(stream);
      const found = { rule: 'ui/overflow', message, element: TEXT, width: 390 };
      await one.post(`/api/v1/requests/${id}/measured`, { findings: [found] });
    }
    stream.close();
    const measured = (await Promise.all(answers)).map((answer) =>
      answer.findings.map((finding) => finding.message),
    );
    assert.deepEqual(measured.toSorted(), [['First.'], ['Second.']]);
  }));

test('a change moves a section of the page, and Undo puts it back', () =>
  over(async (one) => {
    const layout = '# Layout: Shop\n\n## pricing\nPurpose: Plans.\n\n## faq\nPurpose: Asked.\n';
    one.drafts.writeText('shop', 'v1/md/layout.md', layout);
    const id = await one.taken();
    const answer = await one.change(id, { order: [{ section: 'faq', after: null }] });
    assert.deepEqual(answer, { applied: true, reason: null, findings: [] });
    const moved = one.text('md/layout.md') ?? '';
    assert.ok(moved.indexOf('## faq') < moved.indexOf('## pricing'), moved);
    await one.decide(id, false);
    assert.equal(one.text('md/layout.md'), layout);
  }));

test('a section that stands there already is no change: the undo of the message stays whole', () =>
  over(async (one) => {
    const layout = '# Layout: Shop\n\n## pricing\nPurpose: Plans.\n\n## faq\nPurpose: Asked.\n';
    one.drafts.writeText('shop', 'v1/md/layout.md', layout);
    const id = await one.taken();
    await one.change(id, textChange('Our plans'));
    const answer = await one.change(id, { order: [{ section: 'faq', after: 'pricing' }] });
    assert.deepEqual(answer, { applied: true, reason: null, findings: [] });
    assert.equal(readRequests(one.drafts, 'shop').at(-1)?.changes.length, 1);
  }));

test('a taken message is read with its code, the page, the kit, the chat and the flows', () =>
  over(async (one) => {
    const first = await one.taken({ text: 'Shorter' });
    await one.post(`/api/v1/requests/${first}/done`, { message: 'Made it shorter' });
    const id = await one.taken();
    const context = json<RequestContext>((await one.get(`/api/v1/requests/${id}`)).text);
    assert.deepEqual(context.sources, [
      { file: TSX_FILE, text: PRICING },
      { file: SCSS_FILE, text: SHEET },
    ]);
    assert.match(context.outline, /^ {4}sections\/Pricing:section\/Stack\/Text Text "Plans"$/m);
    assert.deepEqual(context.catalog.map((component) => component.name).sort(), ['Stack', 'Text']);
    assert.match(context.decisions, /Plain words\./);
    assert.deepEqual(context.talk, [
      { elements: [TEXT], text: 'Shorter', answer: 'Made it shorter', decision: null },
    ]);
    assert.deepEqual(context.flows, [{ id: 'buy', name: 'Buy', routes: [] }]);
    assert.deepEqual(context.screens, [{ slug: 'shop', title: 'Shop' }]);
  }));

const SECTION = 'sections/Pricing:section';
const BAR = 'src/tsx/sections/pricing/Bar.tsx';
const BAR_SHEET = 'src/scss/sections/pricing/bar.scss';
const MENU = 'src/tsx/sections/pricing/Menu.tsx';
const MENU_SHEET = 'src/scss/sections/pricing/menu.scss';
/** A section that only places its parts, one of which draws another, beside an element of its own. */
const PARTED: Record<string, string> = {
  [TSX_FILE]: `import { Bar } from './pricing/Bar.tsx';

export function Pricing(_props: { state: string }) {
  return (
    <section className="pricing">
      <Bar />
      <p>Aside</p>
    </section>
  );
}
`,
  [BAR]: `import { Menu } from './Menu';

export function Bar() {
  return (
    <nav className="bar">
      <Menu />
    </nav>
  );
}
`,
  [BAR_SHEET]: '.bar {\n  margin: 0;\n}\n',
  [MENU]: `export function Menu() {
  return <ul className="menu" />;
}
`,
  [MENU_SHEET]: '.menu {\n  margin: 0;\n}\n',
};

/** Writes the section and its parts, with the ids a build of them names. */
function withParts(one: Studio): void {
  for (const [file, text] of Object.entries(PARTED)) {
    one.drafts.writeText('shop', `v1/${file}`, text);
  }
  const ids = {
    [SECTION]: { file: TSX_FILE, line: 5, column: 5, tag: 'section' },
    [`${SECTION}/p`]: { file: TSX_FILE, line: 7, column: 7, tag: 'p' },
    'sections/pricing/Bar:nav': { file: BAR, line: 5, column: 5, tag: 'nav' },
    'sections/pricing/Menu:ul': { file: MENU, line: 2, column: 10, tag: 'ul' },
  };
  one.drafts.writeText('shop', 'v1/build/json/ids.json', JSON.stringify({ schemaVersion: 1, ids }));
}

test('a message about an element reads and changes the parts it draws, all the way down', () =>
  over(async (one) => {
    withParts(one);
    const id = await one.taken({ elements: [SECTION] });
    const context = json<RequestContext>((await one.get(`/api/v1/requests/${id}`)).text);
    assert.deepEqual(
      context.sources.map((source) => source.file),
      [TSX_FILE, SCSS_FILE, BAR, BAR_SHEET, MENU, MENU_SHEET],
    );
    const answer = await one.change(id, {
      files: [
        { file: BAR, hunks: [{ find: '"bar"', replace: '"bar wide"' }] },
        { file: BAR_SHEET, hunks: [{ find: 'margin: 0;', replace: 'margin: auto;' }] },
      ],
    });
    assert.deepEqual([answer.applied, answer.reason], [true, null]);
    assert.equal(
      one.text(BAR),
      PARTED[BAR]?.replace('"bar"', () => '"bar wide"'),
    );
    assert.equal(one.text(BAR_SHEET), '.bar {\n  margin: auto;\n}\n');
  }));

test('a message about an element beside the parts gets its own file and sheet only', () =>
  over(async (one) => {
    withParts(one);
    const id = await one.taken({ elements: [`${SECTION}/p`] });
    const context = json<RequestContext>((await one.get(`/api/v1/requests/${id}`)).text);
    assert.deepEqual(context.sources, [
      { file: TSX_FILE, text: PARTED[TSX_FILE] },
      { file: SCSS_FILE, text: SHEET },
    ]);
  }));

test('the kit comes in short or by component; a message that is not taken gets nothing', () =>
  over(async (one) => {
    const id = await one.taken();
    const path = `/api/v1/requests/${id}`;
    const kit = json<RequestKit>((await one.get(`${path}/kit`)).text);
    assert.ok('components' in kit);
    assert.ok(kit.components.some((component) => component.name === 'Stack'));
    assert.match(Object.keys(kit.tokens.color ?? {}).join(), /^--kit-color-/);
    const stack = json<RequestKit>((await one.get(`${path}/kit?name=Stack`)).text);
    assert.ok('component' in stack);
    assert.equal(stack.component.name, 'Stack');
    assert.equal((await one.get(`${path}/kit?name=Nothing`)).status, 404);
    assert.equal((await one.post(`${path}/change`, {})).status, 422);

    await one.post(`${path}/done`, { message: 'Done' });
    const answers = [
      await one.get(`${path}/kit`),
      await one.post(`${path}/change`, textChange('Late')),
      await one.post(`${path}/measured`, { findings: [] }),
    ];
    for (const answer of answers) {
      assert.equal(answer.status, 409);
      assert.equal(json<{ code: string }>(answer.text).code, 'REQUEST_NOT_TAKEN');
    }
    assert.equal(one.text(), PRICING);
  }));
