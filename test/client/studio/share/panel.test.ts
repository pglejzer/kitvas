// The host's panel: both names of a guest, the fields that hold a name to its rule, and what it
// marks as unsaved.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createPanel } from '../../../../client/studio/share/panel.ts';
import { setPeople } from '../../../../client/studio/share/state.ts';
import type { GuestView, SharingView } from '../../../../src/shared/values/share.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';

/** Just enough of an element: what is written as text, and no way to write markup. */
class Fake {
  textContent = '';
  className = '';
  hidden = false;
  value = '';
  maxLength = 0;
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, string> = {};
  readonly attrs = new Set<string>();
  children: Fake[] = [];
  private readonly heard: [string, (event: object) => void][] = [];
  setAttribute(name: string): void {
    this.attrs.add(name);
  }
  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.attrs.add(name);
    else this.attrs.delete(name);
  }
  addEventListener(type: string, listener: (event: object) => void): void {
    this.heard.push([type, listener]);
  }
  fire(type: string, event: object = {}): void {
    for (const [name, listener] of this.heard) if (name === type) listener(event);
  }
  append(...nodes: Fake[]): void {
    this.children.push(...nodes);
  }
  insertBefore(node: Fake, at: Fake | null): void {
    const index = at ? this.children.indexOf(at) : this.children.length;
    this.children.splice(index, 0, node);
  }
  get lastElementChild(): { remove(): void } {
    return { remove: () => void this.children.pop() };
  }
  set innerHTML(_value: string) {
    throw new Error('markup');
  }
}

/** The elements made so far. */
const made: Fake[] = [];

const names = ['document', 'navigator', 'fetch'] as const;
const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
before(() => {
  const createElement = (): Fake => {
    const node = new Fake();
    made.push(node);
    return node;
  };
  const standIns = {
    // No block of texts: every word reads as its key.
    document: { createElement, createTextNode: createElement, getElementById: () => null },
    navigator: { clipboard: { writeText: async () => {} } },
    // The studio's one answer here: the link and code of the guest 'b'.
    fetch: async () =>
      new Response(JSON.stringify({ id: 'b', link: 'https://share.example/j', code: 'K7M4QX' })),
  };
  for (const name of names) {
    Object.defineProperty(globalThis, name, { configurable: true, value: standIns[name] });
  }
});
after(() => {
  names.forEach((name, index) => {
    const was = had[index];
    if (was) Object.defineProperty(globalThis, name, was);
    else Reflect.deleteProperty(globalThis, name);
  });
});

const all = (node: Fake): Fake[] => [node, ...node.children.flatMap(all)];
const texts = (node: Fake): string[] => all(node).map((part) => part.textContent);

const view = (name: string, state: GuestView['state'] = 'here', id = 'a'): SharingView => ({
  on: true,
  slug: 'shop',
  title: 'Shop',
  since: '2026-01-01T10:00:00.000Z',
  host: 'Nina',
  guests: [{ id, name, tone: 1, state }],
  ready: true,
});

/** A panel that shows one guest, and the words of their row. */
function panelFor(name: string) {
  const panel = createPanel();
  panel.show(view(name));
  return { panel, words: () => texts(panel.element as unknown as Fake) };
}

test('a row says the given name, and the other one the guest goes by', () => {
  const { panel, words } = panelFor('Anna');
  assert.ok(words().includes('guest.here'), 'no room heard: the given name alone');
  setPeople([{ id: 'a', name: 'Basia', tone: 1, state: 'here' }]);
  panel.show(view('Anna'));
  assert.ok(words().includes('Anna'));
  assert.ok(words().includes('guest.as'));
  setPeople([{ id: 'a', name: 'Anna', tone: 1, state: 'here' }]);
  panel.show(view('Anna'));
  assert.ok(!words().includes('guest.as'));
});

test('a hostile name stays text in a row', () => {
  for (const [kind, name] of Object.entries(HOSTILE)) {
    assert.ok(panelFor(name).words().includes(name), kind);
  }
});

test('a name field keeps letters alone, once a letter is composed', () => {
  made.length = 0;
  createPanel();
  const fields = made.filter((node) => node.maxLength === 20);
  assert.equal(fields.length, 2, "the guest's and the host's");
  const [field] = fields as [Fake, Fake];
  field.value = 'An na 2';
  field.fire('input', { isComposing: true });
  assert.equal(field.value, 'An na 2');
  field.fire('input', { isComposing: false });
  assert.equal(field.value, 'Anna');
});

test('until the address works the panel says so and takes no guests', () => {
  const panel = createPanel();
  const hidden = (ready: boolean): boolean[] => {
    panel.show({ ...view('Ola'), ready } as SharingView);
    const parts = all(panel.element as unknown as Fake);
    return ['share-waiting', 'share-add', 'k-meta share-count'].map((name) => {
      const part = parts.find((node) => node.className === name);
      assert.ok(part, name);
      return part.hidden;
    });
  };
  assert.deepEqual(hidden(false), [false, true, true]);
  assert.deepEqual(hidden(true), [true, false, false]);
});

/** A panel whose guest 'b' has not joined yet, its add form, and the way to add that guest. */
function adding() {
  const panel = createPanel();
  panel.show(view('Ola', 'waiting', 'b'));
  const element = panel.element as unknown as Fake;
  const part = (holds: (node: Fake) => boolean): Fake => {
    const found = all(element).find(holds);
    assert.ok(found);
    return found;
  };
  const form = part((node) => node.className === 'share-add');
  const submit = async (): Promise<void> => {
    form.fire('submit', { preventDefault: () => {} });
    await new Promise((resolve) => setImmediate(resolve));
  };
  return { part, form, submit };
}

test('a half typed name marks the form, and adding the guest clears the mark', async () => {
  const { form, submit } = adding();
  const [field] = form.children as [Fake];
  field.value = 'Ol';
  field.fire('input', {});
  assert.ok(form.attrs.has('data-unsaved'));
  await submit();
  assert.equal(field.value, '');
  assert.ok(!form.attrs.has('data-unsaved'));
});

test("a new guest's box is unsaved until the magic link is copied, not the plain one", async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { part, submit } = adding();
  await submit();
  const box = part((node) => node.className === 'share-pass');
  assert.ok(box.attrs.has('data-unsaved'));
  const copy = async (label: string): Promise<void> => {
    part((node) => node.textContent === label).fire('click');
    await new Promise((resolve) => setImmediate(resolve));
  };
  await copy('pass.copyLink');
  assert.ok(box.attrs.has('data-unsaved'));
  await copy('pass.copyMagic');
  assert.ok(!box.attrs.has('data-unsaved'));
});
