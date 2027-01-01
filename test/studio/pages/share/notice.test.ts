// The notice before a sharing, as the page draws it: the two ways it opens on, each way's own view,
// its pictures of the draft, the box to tick and its one main button.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_GUESTS } from '../../../../src/shared/values/share.ts';
import { escapeHtml } from '../../../../src/studio/pages/html.ts';
import { shareNotice } from '../../../../src/studio/pages/share/notice.ts';
import { t } from '../../../helpers/translate.ts';

const PICTURE = 'https://example.invalid/card.webp';
const notice = shareNotice(t, 'orders<b>', 'Orders <today>', PICTURE).text;
/** One view of the window: the two ways, then the live one's, then claude.ai's. */
const view = (id: 'ways' | 'live' | 'claude'): string =>
  notice.slice(notice.indexOf(`data-share-view="${id}"`)).split('data-share-view=')[1] ?? '';

const says = (text: string, key: string, params: Record<string, number> = {}): void => {
  assert.ok(text.includes(escapeHtml(t(`studio.share.${key}`, params))), key);
};

test('the live view says who does what, the steps and what to check first', () => {
  const live = view('live');
  for (const key of ['live.title', 'guests', 'guests.not', 'before', 'before.text'])
    says(live, key);
  for (const key of ['sample.first', 'sample.second', 'sample.said']) says(live, key);
  for (const step of ['start', 'invite', 'stop']) {
    says(live, `step.${step}`);
    says(live, `step.${step}.text`, { minutes: 10 });
  }
  says(live, 'live.lead', { max: MAX_GUESTS });
  assert.match(live, /data-share-tool.*data-share-confirm/s);
});

test('it opens on the two ways, a button each with what the way takes', () => {
  const ways = view('ways');
  says(ways, 'ways');
  for (const way of ['live', 'claude']) {
    assert.ok(ways.includes(`data-share-pick="${way}">${t(`studio.share.way.${way}`)}<svg`), way);
    for (const fact of ['text', 'need', 'works']) {
      says(ways, `way.${way}.${fact}`, { max: MAX_GUESTS });
    }
  }
});

test('only the two ways show at first, and each other view leads back to its way', () => {
  assert.deepEqual(
    [...notice.matchAll(/data-share-view="(\w+)"( hidden)?>/g)].map((match) => [
      match[1],
      match[2] !== undefined,
    ]),
    [
      ['ways', false],
      ['live', true],
      ['claude', true],
    ],
  );
  for (const way of ['live', 'claude'] as const) {
    assert.ok(view(way).includes(`data-share-back="${way}">`), way);
  }
});

test("claude.ai's view has its three steps and nothing to tick or start", () => {
  const claude = view('claude');
  const keys = ['claude.title', 'claude.lead', 'claude.guests', 'claude.guests.more', 'before'];
  for (const step of ['ask', 'invite', 'apply']) {
    keys.push(`claude.step.${step}`, `claude.step.${step}.text`);
  }
  for (const key of [...keys, 'claude.before.text']) says(claude, key);
  assert.doesNotMatch(claude, /<input|data-share-start/);
});

test('the command to copy names the draft, escaped', () => {
  assert.ok(view('claude').includes('<code>/kitvas:handoff claude orders&lt;b&gt;</code>'));
  assert.match(view('claude'), /data-copy /);
});

test('every screen holds the title under the picture, and no frame', () => {
  const screen = `<span>${escapeHtml('Orders <today>')}</span><img `;
  for (const [id, screens] of [
    ['ways', 4],
    ['live', 3],
    ['claude', 1],
  ] as const) {
    assert.equal(view(id).split(screen).length - 1, screens, id);
  }
  assert.doesNotMatch(notice, /<iframe/);
});

test('with no picture the screens hold the title alone, and there is no image', () => {
  const bare = shareNotice(t, 'orders', 'Orders', null).text;
  assert.equal(bare.split('<span>Orders</span></div>').length - 1, 8);
  assert.doesNotMatch(bare, /<img/);
});

test('the threads are one for each guest a sharing holds, each tone once', () => {
  const tones = [...view('live').matchAll(/<g data-tone="(\d+)">/g)].map((match) =>
    Number(match[1]),
  );
  assert.deepEqual(
    tones.toSorted((a, b) => a - b),
    Array.from({ length: MAX_GUESTS }, (_, index) => index + 1),
  );
});

test('the box, not ticked, stands in its card before the foot, and Start is drawn disabled', () => {
  const live = view('live');
  const card = live.slice(live.indexOf('share-consent'), live.indexOf('share-foot'));
  const label = /<label class="share-confirm">.*?<\/label>/s.exec(card)?.[0] ?? '';
  assert.match(label, /<input type="checkbox" data-share-confirm>/);
  for (const key of ['confirm', 'own']) {
    assert.ok(label.includes(escapeHtml(t(`studio.share.${key}`))), key);
  }
  assert.match(live.slice(live.indexOf('share-foot')), /data-share-start disabled>/);
});

test('it is closed, has a name and one main button, and no inline style', () => {
  assert.doesNotMatch(notice, /<dialog[^>]*\sopen[\s>]/);
  assert.ok(notice.includes(` aria-label="${t('studio.share.open')}">`));
  assert.equal(notice.match(/k-btn-primary/g)?.length, 1);
  assert.doesNotMatch(notice, /\sstyle=/);
});
