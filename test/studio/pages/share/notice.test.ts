// The notice before a sharing, as the page draws it: every part it says, its pictures of the draft,
// its name, the box to tick and its one main button.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_GUESTS } from '../../../../src/shared/values/share.ts';
import { escapeHtml } from '../../../../src/studio/pages/html.ts';
import { shareNotice } from '../../../../src/studio/pages/share/notice.ts';
import { t } from '../../../helpers/translate.ts';

const PICTURE = 'https://example.invalid/card.webp';
const notice = shareNotice(t, 'Orders <today>', PICTURE).text;

const says = (key: string, params: Record<string, number> = {}): void => {
  assert.ok(notice.includes(escapeHtml(t(`studio.share.${key}`, params))), key);
};

test('the notice says who does what, the steps and what to check first', () => {
  for (const key of ['title', 'guests', 'guests.not', 'before', 'before.text']) says(key);
  for (const key of ['sample.first', 'sample.second', 'sample.said']) says(key);
  for (const step of ['start', 'invite', 'stop']) {
    says(`step.${step}`);
    says(`step.${step}.text`, { minutes: 10 });
  }
  says('lead', { max: MAX_GUESTS });
});

test('the three screens hold the title under the picture, and no frame', () => {
  const screen = `aria-hidden="true"><span>${escapeHtml('Orders <today>')}</span><img `;
  assert.equal(notice.split(screen).length - 1, 3);
  assert.equal(notice.split(`src="${PICTURE}"`).length - 1, 3);
  assert.doesNotMatch(notice, /<iframe/);
});

test('with no picture the screens hold the title alone, and there is no image', () => {
  const bare = shareNotice(t, 'Orders', null).text;
  assert.equal(bare.split('aria-hidden="true"><span>Orders</span></div>').length - 1, 3);
  assert.doesNotMatch(bare, /<img/);
});

test('the threads are one for each guest a sharing holds, each tone once', () => {
  const tones = [...notice.matchAll(/<g data-tone="(\d+)">/g)].map((match) => Number(match[1]));
  assert.deepEqual(
    tones.toSorted((a, b) => a - b),
    Array.from({ length: MAX_GUESTS }, (_, index) => index + 1),
  );
});

test('the box, not ticked, stands in its card before the foot, and Start is drawn disabled', () => {
  const card = notice.slice(notice.indexOf('share-consent'), notice.indexOf('share-foot'));
  const label = /<label class="share-confirm">.*?<\/label>/s.exec(card)?.[0] ?? '';
  assert.match(label, /<input type="checkbox" data-share-confirm>/);
  for (const key of ['confirm', 'own']) {
    assert.ok(label.includes(escapeHtml(t(`studio.share.${key}`))), key);
  }
  assert.match(notice.slice(notice.indexOf('share-foot')), /data-share-start disabled>/);
});

test('it is closed, has a name and one main button, and no inline style', () => {
  assert.doesNotMatch(notice, /<dialog[^>]*\sopen[\s>]/);
  assert.match(notice, /aria-labelledby="share-notice-title"/);
  assert.ok(notice.includes('<h2 id="share-notice-title">'));
  assert.equal(notice.match(/k-btn-primary/g)?.length, 1);
  assert.doesNotMatch(notice, /\sstyle=/);
});
