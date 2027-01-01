// The notice before a sharing, as the page draws it: every part it says, its pictures of the draft,
// its name, the box to tick and its one main button.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_GUESTS } from '../../../../src/shared/values/share.ts';
import { escapeHtml } from '../../../../src/studio/pages/html.ts';
import { shareNotice } from '../../../../src/studio/pages/share/notice.ts';
import { t } from '../../../helpers/translate.ts';

const PICTURE = 'https://example.invalid/card.webp';
const notice = shareNotice(t, 'orders<b>', 'Orders <today>', PICTURE).text;
/** One way's part of the window; the claude.ai part stands last, before the foot. */
const part = (way: 'live' | 'claude'): string =>
  notice.slice(
    notice.indexOf(`data-share-way="${way}"`),
    notice.indexOf(way === 'live' ? 'data-share-way="claude"' : 'share-foot'),
  );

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
  says('lead');
});

test('two ways to share, one choice of the two, the live one chosen at first', () => {
  const radios = [...notice.matchAll(/<input type="radio"[^>]*>/g)].map((match) => match[0]);
  assert.deepEqual(radios, [
    '<input type="radio" name="share-way" value="live" checked>',
    '<input type="radio" name="share-way" value="claude">',
  ]);
  assert.ok(notice.includes(`<legend class="k-sr">${escapeHtml(t('studio.share.ways'))}</legend>`));
  for (const key of ['way.live', 'way.claude', 'way.claude.text']) says(key);
  says('way.live.text', { max: MAX_GUESTS });
});

test('each way has its own part: the tunnel and the box in one, three steps in the other', () => {
  assert.match(part('live'), /data-share-tool.*data-share-confirm/s);
  const claude = part('claude');
  const keys = ['claude.guests', 'claude.guests.more', 'before', 'claude.before.text'];
  for (const step of ['ask', 'invite', 'apply']) {
    keys.push(`claude.step.${step}`, `claude.step.${step}.text`);
  }
  for (const key of keys) assert.ok(claude.includes(escapeHtml(t(`studio.share.${key}`))), key);
  assert.doesNotMatch(claude, /<input/);
});

test('the command to copy names the draft, escaped', () => {
  assert.ok(part('claude').includes('<code>/kitvas:handoff claude orders&lt;b&gt;</code>'));
  assert.match(part('claude'), /data-copy /);
});

test('the three screens hold the title under the picture, and no frame', () => {
  const screen = `aria-hidden="true"><span>${escapeHtml('Orders <today>')}</span><img `;
  assert.equal(notice.split(screen).length - 1, 3);
  assert.equal(notice.split(`src="${PICTURE}"`).length - 1, 3);
  assert.doesNotMatch(notice, /<iframe/);
});

test('with no picture the screens hold the title alone, and there is no image', () => {
  const bare = shareNotice(t, 'orders', 'Orders', null).text;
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
