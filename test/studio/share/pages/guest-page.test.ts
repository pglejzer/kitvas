// The guest page: the shown version in one card, the fixed parts its script works, only words of
// the locale in its block.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Shown } from '../../../../src/shared/values/share.ts';
import { COMMENT_TEXT_KEYS } from '../../../../src/studio/pages/editor/edit-texts-comments.ts';
import { escapeHtml } from '../../../../src/studio/pages/html.ts';
import { guestPage } from '../../../../src/studio/share/pages/guest-page.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';
import { t } from '../../../helpers/translate.ts';

const SHOWN: Shown = {
  version: 3,
  state: 'filled',
  choice: { columns: '2' },
  width: 1280,
  cards: 1,
  stateLabel: 'With data',
  build: 4,
};

const render = (shown: Shown = SHOWN, title = 'Shop', name = 'Anna'): string =>
  guestPage(
    { t, skin: '' },
    { title, name, nonce: 'N', host: 'x.example.invalid', key: 'KEY', shown },
  );

test('main carries what the canvas reads, the build, and no draft', () => {
  const text = render();
  const main = /<main [^>]*>/.exec(text)?.[0] ?? '';
  for (const part of [
    'data-state="filled"',
    'data-version="3"',
    'data-width="1280"',
    'data-mode="preview"',
    'data-build="4"',
  ]) {
    assert.ok(main.includes(part), part);
  }
  assert.ok(!main.includes('data-draft'));
  assert.ok(!main.includes('data-view'));
  assert.ok(!main.includes('data-script'));
  const custom = render({ ...SHOWN, width: 1000, script: 's.js' });
  assert.ok(/<main [^>]*data-view="1000"/.test(custom));
  assert.ok(/<main [^>]*data-script="s\.js"/.test(custom));
});

test('the frame shows the version under the guest key, through the tunnel', () => {
  const src = /<iframe src="([^"]*)"/.exec(render())?.[1] ?? '';
  assert.ok(
    src.startsWith('/f/KEY/draft/v3/html/index.html?state=filled&amp;opt-columns=2#kitvas='),
    src,
  );
  assert.ok(src.endsWith('&amp;studio=443'));
});

test('the parts the guest script works are there', () => {
  const text = render();
  for (const part of [
    'class="k-bar ',
    'data-guest="said"',
    'data-guest="people"',
    'data-guest="leave"',
    'data-guest="open-comments" aria-controls="guest-comments" aria-expanded="false"',
    'data-guest="people" popovertarget="guest-people"',
    'data-guest="open-people" popovertarget="guest-people"',
    'data-guest="count"',
    'id="guest-people" popover data-guest="list"',
    'data-guest="rows"',
    'role="status" data-guest="nowhere"',
    'data-guest="note" role="status"',
    'id="guest-comments" data-guest="comments"',
    'data-shell="canvas"',
    'data-dock="zoom"',
    '<script type="module" src="/assets/guest.js" nonce="N"></script>',
  ]) {
    assert.ok(text.includes(part), part);
  }
});

test("the comments' button has its word and a count, and the block every text of the panel", () => {
  const text = render();
  const word = t('studio.edit.comments.title');
  assert.ok(text.includes(`>${word}<span class="k-count"></span></button>`));
  const block = /id="edit-texts" nonce="N">(.*?)<\/script>/s.exec(text)?.[1] ?? '';
  const texts = JSON.parse(block) as Record<string, string>;
  const ago = ['now', 'min', 'hour', 'day'].map((unit) => `changes.ago.${unit}` as const);
  for (const key of [...COMMENT_TEXT_KEYS, ...ago]) {
    assert.equal(texts[key], t(`studio.edit.${key}`), key);
  }
});

test("the host's view has a button that is off at first, ahead of the other actions", () => {
  const button = '<button type="button" class="k-btn" data-guest="view" aria-pressed="false">';
  const actions = /<span class="guest-actions">(.*?)<\/span>/.exec(render())?.[1] ?? '';
  assert.ok(actions.startsWith(`${button}${escapeHtml(t('studio.guest.view'))}</button>`), actions);
});

test("the bar's middle has Follow, not pressed at first", () => {
  const title = escapeHtml(t('studio.guest.follow.title'));
  const button = `<button type="button" class="k-btn" data-guest="follow" aria-pressed="false" title="${title}">${escapeHtml(t('studio.guest.follow'))}</button>`;
  const middle = /<div class="k-bar-mid">(.*?)<\/div>/.exec(render())?.[1] ?? '';
  assert.ok(middle.endsWith(button), middle);
});

test("the bar's logo is the brand's", () => {
  assert.ok(render().includes('class="k-logo k-logo-brand"'));
});

test('every script and style carries the nonce, all that the door lets in', () => {
  const tags = render().match(/<(?:script|style)\b[^>]*>/g) ?? [];
  assert.ok(tags.length > 0);
  assert.deepEqual(
    tags.filter((tag) => !tag.includes(' nonce="N"')),
    [],
  );
});

test('the block holds the canvas words and the guest words alone', () => {
  const block = /id="edit-texts" nonce="N">(.*?)<\/script>/s.exec(render())?.[1] ?? '';
  const texts = JSON.parse(block) as Record<string, string>;
  assert.equal(texts['guest.over'], t('studio.guest.over'));
  assert.equal(texts['zoom.fit'], t('studio.edit.zoom.fit'));
  assert.equal(texts['guest.people'], t('studio.guest.people'));
  assert.equal(texts['guest.you'], t('studio.guest.you'));
  assert.equal(texts['guest.name'], t('studio.guest.name'));
  assert.equal(texts['guest.name.taken'], t('studio.guest.name.taken'));
  for (const key of ['here', 'away', 'show', 'where', 'nowhere']) {
    assert.equal(texts[`guest.${key}`], t(`studio.share.guest.${key}`), key);
  }
});

test('a hostile title and name stay text, and are in no block', () => {
  for (const [kind, value] of Object.entries(HOSTILE)) {
    const text = render(SHOWN, value, value);
    assert.ok(text.includes(escapeHtml(value)), kind);
    assert.ok(!text.includes('<img src=x'), kind);
    const block = /id="edit-texts" nonce="N">(.*?)<\/script>/s.exec(text)?.[1] ?? '';
    assert.ok(!block.includes('owned'), kind);
  }
});
