import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  type ChooseButton,
  choose,
  mountChoose,
} from '../../../../client/studio/sketches/choose.ts';
import { fakeDialogPage } from '../../../helpers/studio/fake-dialog.ts';

const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});

function fake(status: number): unknown[] {
  const sent: unknown[] = [];
  globalThis.fetch = (async (path: unknown, init?: RequestInit) => {
    sent.push([String(path), JSON.parse(String(init?.body))]);
    return new Response('{}', { status });
  }) as typeof fetch;
  return sent;
}

function button(name: string): ChooseButton & { attributes: Map<string, string> } {
  const attributes = new Map<string, string>();
  return {
    attributes,
    disabled: false,
    textContent: 'Choose',
    dataset: {
      textNote: `note ${name}`,
      textNoteKeep: `note ${name}, keep`,
      textConfirm: `Choose ${name}?`,
      textChoose: 'Choose',
      textChosen: 'Chosen',
      textSent: `sent ${name}`,
      textFailed: `failed ${name}`,
    },
    setAttribute: (key, value) => {
      attributes.set(key, value);
    },
    removeAttribute: (key) => {
      attributes.delete(key);
    },
  };
}

test('a choice goes to the inbox as a note, and the mark moves to the last one pressed', async () => {
  const sent = fake(202);
  const a = button('a');
  const b = button('b');
  const note = { textContent: '' };
  await choose('shop', a, [a, b], note, false);
  assert.deepEqual(sent[0], [
    '/api/v1/inbox',
    { kind: 'note', slug: 'shop', element: null, text: 'note a' },
  ]);
  assert.equal(a.attributes.get('aria-pressed'), 'true');
  assert.equal(a.textContent, 'Chosen');
  assert.equal(a.disabled, false);
  assert.equal(note.textContent, 'sent a');
  await choose('shop', b, [a, b], note, false);
  assert.equal(a.attributes.has('aria-pressed'), false);
  assert.equal(a.textContent, 'Choose');
  assert.equal(b.textContent, 'Chosen');
});

test('a refusal says so and marks nothing', async () => {
  fake(503);
  const a = button('a');
  const note = { textContent: '' };
  await choose('shop', a, [a], note, false);
  assert.equal(note.textContent, 'failed a');
  assert.equal(a.attributes.size, 0);
  assert.equal(a.textContent, 'Choose');
  assert.equal(a.disabled, false);
});

test('keeping the other sketches is said in the note', async () => {
  const sent = fake(202);
  const a = button('a');
  await choose('shop', a, [a], { textContent: '' }, true);
  assert.deepEqual(sent[0], [
    '/api/v1/inbox',
    { kind: 'note', slug: 'shop', element: null, text: 'note a, keep' },
  ]);
});

test('a press asks first: Cancel sends nothing, the choice carries the checkbox', async () => {
  const sent = fake(202);
  const page = fakeDialogPage();
  try {
    let press = (): void => {};
    const a = Object.assign(button('a'), {
      addEventListener: (_type: string, listener: () => void) => {
        press = listener;
      },
    });
    const main = {
      dataset: { textConfirmBody: 'Body', textKeep: 'Keep', textCancel: 'No' },
      querySelectorAll: () => [a],
      querySelector: () => ({ textContent: '' }),
    };
    mountChoose(main as unknown as HTMLElement, 'shop');
    const answer = async (at: number, keep: boolean): Promise<void> => {
      press();
      const nodes = page.dialog()?.all() ?? [];
      assert.equal(nodes.find((node) => node.tag === 'h2')?.textContent, 'Choose a?');
      const box = nodes.find((node) => node.tag === 'input');
      assert.ok(box);
      assert.equal(box.type, 'checkbox');
      assert.equal(box.checked, false);
      box.checked = keep;
      nodes.filter((node) => node.tag === 'button')[at]?.fire('click');
      await new Promise((resolve) => setImmediate(resolve));
    };
    await answer(0, true);
    assert.equal(sent.length, 0);
    await answer(1, true);
    assert.deepEqual(sent, [
      ['/api/v1/inbox', { kind: 'note', slug: 'shop', element: null, text: 'note a, keep' }],
    ]);
  } finally {
    page.restore();
  }
});
