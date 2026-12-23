// The join page: what a stranger's browser gets, and what its script sends, only on a press.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeHtml } from '../../../../src/studio/pages/html.ts';
import { JOIN_CODE, joinPage } from '../../../../src/studio/share/pages/join-page.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';
import { t } from '../../../helpers/translate.ts';

const SECRET = 'S'.repeat(43);

const render = (name: string): string =>
  joinPage({ t, skin: '', font: Buffer.from('font') }, { nonce: 'N', name });

type Reply = { status: number };

/** The page's parts as the script sees them, and what it did with them. */
function run(hash: string, reply: Reply | Error = { status: 204 }) {
  const sent: { url: string; body: unknown }[] = [];
  const replaced: string[] = [];
  const cleared: string[] = [];
  let submit: (event: { preventDefault(): void }) => void = () => {};
  const form = {
    removed: false,
    addEventListener: (_type: string, listener: typeof submit) => {
      submit = listener;
    },
    remove() {
      this.removed = true;
    },
  };
  const field = { hidden: false };
  const input = { value: '', focus: () => {} };
  let typed: (event: { isComposing: boolean }) => void = () => {};
  const name = {
    value: 'Anna',
    defaultValue: 'Anna',
    addEventListener: (_type: string, listener: typeof typed) => {
      typed = listener;
    },
  };
  const pointer = { textContent: 'Anna' };
  const button = { disabled: false };
  const said = {
    textContent: '',
    getAttribute: (name: string) => (name === 'data-wrong' ? 'wrong' : 'dead'),
  };
  const parts: Record<string, unknown> = {
    form,
    '[data-code]': field,
    'input[name="name"]': name,
    'input[name="code"]': input,
    button,
    '[data-said]': said,
    '.side .who-name': pointer,
  };
  const location = {
    hash,
    pathname: `/j/${SECRET}`,
    replace: (to: string) => replaced.push(to),
  };
  const history = { replaceState: (_s: unknown, _t: string, to: string) => cleared.push(to) };
  const fetch = (url: string, init: { body: string }) => {
    sent.push({ url, body: JSON.parse(init.body) });
    return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply);
  };
  new Function('document', 'location', 'history', 'fetch', JOIN_CODE)(
    { querySelector: (selector: string) => parts[selector] },
    location,
    history,
    fetch,
  );
  const press = async (): Promise<void> => {
    submit({ preventDefault: () => {} });
    // The answer is read in the turns after the press.
    for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
  };
  const type = (value: string, isComposing = false): void => {
    name.value = value;
    typed({ isComposing });
  };
  return { sent, replaced, cleared, form, field, input, button, said, press, name, pointer, type };
}

test('the page holds neither the secret nor a code', () => {
  const text = render('Anna');
  assert.ok(!text.includes(SECRET));
  assert.ok(!text.includes('K7M4QX'));
  assert.ok(text.includes(t('studio.guest.join.title')));
  assert.match(text, /<input type="text" name="name" value="Anna" maxlength="20" required /);
  assert.ok(text.includes('class="k-logo k-logo-brand"'));
  assert.ok(text.includes('data:font/woff2;base64,'));
  assert.ok(!/src="|<link/.test(text), 'it loads no file');
  assert.ok(!text.includes('<img'), 'it shows nothing of the draft');
});

test('every hostile name stays text', () => {
  for (const [kind, name] of Object.entries(HOSTILE)) {
    const text = render(name);
    assert.ok(text.includes(`value="${escapeHtml(name)}"`), kind);
    assert.ok(text.includes(`<span class="who-name">${escapeHtml(name)}</span>`), kind);
    assert.ok(!text.includes('<img src=x'), kind);
  }
});

test('a loaded link sends nothing, with a code or without', () => {
  const magic = run('#K7M4QX');
  assert.equal(magic.sent.length, 0);
  assert.deepEqual(magic.cleared, [`/j/${SECRET}`]);
  assert.equal(magic.field.hidden, true);
  const typed = run('');
  assert.equal(typed.sent.length, 0);
  assert.equal(typed.field.hidden, false);
  assert.deepEqual(typed.cleared, []);
});

test('two quick presses send one request, with the code of the link', async () => {
  const page = run('#K7M4QX', { status: 204 });
  void page.press();
  await page.press();
  const body = { secret: SECRET, code: 'K7M4QX', name: 'Anna' };
  assert.deepEqual(page.sent, [{ url: '/join', body }]);
  assert.deepEqual(page.replaced, ['/']);
});

test('the name keeps its letters while typed, and the pointer in the picture shows it', () => {
  const page = run('');
  page.type('Ba sia 2!');
  assert.equal(page.name.value, 'Basia');
  assert.equal(page.pointer.textContent, 'Basia');
  // A letter still being composed is left as it is.
  page.type('Basia`', true);
  assert.equal(page.name.value, 'Basia`');
  page.type('');
  assert.equal(page.pointer.textContent, 'Anna', 'the given name stands in');
});

test('the press sends the letters of the name alone', async () => {
  const page = run('#K7M4QX');
  page.name.value = ' Zoe\u0308 <3 ';
  await page.press();
  const body = { secret: SECRET, code: 'K7M4QX', name: 'Zoë' };
  assert.deepEqual(page.sent[0]?.body, body);
});

test('a typed code goes upper-cased without spaces, and nothing goes without one', async () => {
  const page = run('');
  await page.press();
  assert.equal(page.sent.length, 0);
  page.input.value = ' k7m 4qx ';
  await page.press();
  assert.deepEqual(page.sent[0]?.body, { secret: SECRET, code: 'K7M4QX', name: 'Anna' });
});

test('a wrong code is said and the field stays, also for a magic link', async () => {
  const page = run('#K7M4QX', { status: 403 });
  await page.press();
  assert.equal(page.said.textContent, 'wrong');
  assert.equal(page.field.hidden, false);
  assert.equal(page.button.disabled, false);
  assert.equal(page.form.removed, false);
});

test('any other answer says the link is dead and takes the form away', async () => {
  const page = run('', { status: 404 });
  page.input.value = 'k7m4qx';
  await page.press();
  assert.equal(page.said.textContent, 'dead');
  assert.equal(page.form.removed, true);
});

test('no answer at all lets the person press again', async () => {
  const page = run('#K7M4QX', new Error('offline'));
  await page.press();
  assert.equal(page.form.removed, false);
  assert.equal(page.button.disabled, false);
  await page.press();
  assert.equal(page.sent.length, 2);
});
