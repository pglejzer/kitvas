import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readLinks } from '../../../../src/drafts/index.ts';
import type { ChangeEvent } from '../../../../src/studio/api/requests/change-schemas.ts';
import { readRequests } from '../../../../src/studio/requests/request-file.ts';
import { openEvents } from '../../../helpers/studio/events.ts';
import {
  json,
  messageStudio,
  PRICING,
  SCSS_FILE,
  TEXT,
  TSX_FILE,
  textChange,
} from '../../../helpers/studio/message-studio.ts';

const withText = (text: string): string => PRICING.replace('Plans', () => text);

type Studio = Awaited<ReturnType<typeof messageStudio>>;
const decisions = (one: Studio) =>
  readRequests(one.drafts, 'shop').map((request) => request.decision);

test('Undo takes every change of the message back, as one step of its own', async () => {
  const one = await messageStudio();
  try {
    const id = await one.taken();
    await one.change(id, textChange('Our plans'));
    await one.change(id, textChange('All plans', 'Our plans'));
    await one.post(`/api/v1/requests/${id}/done`, { message: 'Done' });
    const stream = await openEvents(one.studio.port, one.auth);
    const undone = await one.decide(id, false);
    assert.deepEqual([undone.status, json(undone.text)], [200, { decision: 'undone' }]);
    assert.equal(one.text(), PRICING);
    assert.deepEqual(decisions(one), ['undone']);
    const heard = await stream.next();
    stream.close();
    assert.equal(heard.event, 'change');
    const back = json<ChangeEvent>(heard.data);
    assert.deepEqual([back.undo, back.first, back.ops.length], [true, true, 2]);
  } finally {
    await one.studio.close();
  }
});

test('Undo keeps what the person wrote elsewhere in the file', async () => {
  const one = await messageStudio();
  try {
    const id = await one.taken();
    await one.change(id, textChange('Our plans'));
    const wider = (text: string): string => text.replace('gap="12"', () => 'gap="16"');
    one.drafts.writeText('shop', `v2/${TSX_FILE}`, wider(withText('Our plans')));
    assert.equal((await one.decide(id, false)).status, 200);
    assert.equal(one.text(), wider(PRICING));
  } finally {
    await one.studio.close();
  }
});

test('Undo refuses, and changes nothing, when the same place was edited since', async () => {
  const one = await messageStudio();
  try {
    const id = await one.taken();
    const sheet = { file: SCSS_FILE, hunks: [{ find: 'margin: 0;', replace: 'margin: auto;' }] };
    await one.change(id, { files: [...textChange('Our plans').files, sheet] });
    one.drafts.writeText('shop', `v2/${TSX_FILE}`, withText('My plans'));
    const refused = await one.decide(id, false);
    assert.equal(refused.status, 409);
    assert.equal(json<{ code: string }>(refused.text).code, 'REQUEST_UNDO_STALE');
    assert.equal(one.text(), withText('My plans'));
    assert.match(one.text(SCSS_FILE) ?? '', /margin: auto;/);
    assert.deepEqual(decisions(one), [null]);
  } finally {
    await one.studio.close();
  }
});

test('Undo only marks a message whose files already read as before', async () => {
  const one = await messageStudio();
  try {
    const id = await one.taken();
    await one.change(id, textChange('Our plans'));
    one.drafts.writeText('shop', `v2/${TSX_FILE}`, PRICING);
    assert.equal((await one.decide(id, false)).status, 200);
    assert.equal(one.text(), PRICING);
    assert.deepEqual(decisions(one), ['undone']);
  } finally {
    await one.studio.close();
  }
});

test('a section the person already moved back is only marked too', async () => {
  const one = await messageStudio();
  try {
    const layout = '# Layout: Shop\n\n## pricing\nPurpose: Plans.\n\n## faq\nPurpose: Asked.\n';
    one.drafts.writeText('shop', 'v1/md/layout.md', layout);
    const id = await one.taken();
    const order = [{ section: 'faq', after: null }];
    await one.change(id, { ...textChange('Our plans'), order });
    one.drafts.writeText('shop', `v2/${TSX_FILE}`, PRICING);
    one.drafts.writeText('shop', 'v2/md/layout.md', layout);
    assert.equal((await one.decide(id, false)).status, 200);
    assert.deepEqual(decisions(one), ['undone']);
  } finally {
    await one.studio.close();
  }
});

test('Undo works after the studio was started again', async () => {
  const first = await messageStudio();
  const id = await first.taken();
  await first.change(id, textChange('Our plans'));
  await first.studio.close();
  const second = await messageStudio(first.drafts);
  try {
    assert.equal((await second.decide(id, false)).status, 200);
    assert.equal(second.text(), PRICING);
  } finally {
    await second.studio.close();
  }
});

test('links and addresses are set with the code, and Undo puts them back', async () => {
  const one = await messageStudio();
  try {
    const id = await one.taken();
    const to = { draft: 'shop' };
    const change = {
      ...textChange('Our plans'),
      links: [{ element: TEXT, to }],
      routes: [{ flow: 'buy', path: '/plans', to }],
    };
    assert.equal((await one.change(id, change)).applied, true);
    const links = () => readLinks(one.drafts, 'shop').links.map((link) => [link.element, link.to]);
    assert.deepEqual(links(), [[TEXT, to]]);
    assert.deepEqual(one.flows().flows[0]?.routes, [{ path: '/plans', to }]);
    assert.equal((await one.decide(id, false)).status, 200);
    assert.deepEqual(links(), []);
    assert.deepEqual(one.flows().flows[0]?.routes, []);
    assert.equal(one.text(), PRICING);
  } finally {
    await one.studio.close();
  }
});

test('stopping a taken message puts back what it changed', async () => {
  const one = await messageStudio();
  try {
    const id = await one.taken();
    await one.change(id, textChange('Our plans'));
    assert.equal((await one.post(`/api/v1/drafts/shop/requests/${id}/drop`, {})).status, 200);
    assert.equal(one.text(), PRICING);
  } finally {
    await one.studio.close();
  }
});

test('Stop ends the work also when its change cannot go back: the change stays', async () => {
  const one = await messageStudio();
  try {
    const id = await one.taken();
    await one.change(id, textChange('Our plans'));
    one.drafts.writeText('shop', `v2/${TSX_FILE}`, withText('My plans'));
    const stopped = await one.post(`/api/v1/drafts/shop/requests/${id}/drop`, {});
    assert.equal(stopped.status, 200, stopped.text);
    assert.equal(json<{ status: string }>(stopped.text).status, 'dropped');
    assert.equal(one.text(), withText('My plans'));
    assert.deepEqual(decisions(one), [null]);
  } finally {
    await one.studio.close();
  }
});

test('Keep takes the undecided messages before it along', async () => {
  const one = await messageStudio();
  try {
    const first = await one.taken();
    await one.post(`/api/v1/requests/${first}/done`, { message: 'Done' });
    const id = await one.taken({ follows: first });
    await one.post(`/api/v1/requests/${id}/done`, { message: 'Done' });
    assert.deepEqual(json((await one.decide(id, true)).text), { decision: 'kept' });
    assert.deepEqual(decisions(one), ['kept', 'kept']);
  } finally {
    await one.studio.close();
  }
});
