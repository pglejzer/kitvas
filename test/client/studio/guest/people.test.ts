// The people on a guest's page: the discs, the count and the list, every name of a stranger text.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mountGuestPeople } from '../../../../client/studio/guest/people.ts';
import type { Person } from '../../../../src/shared/values/share.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';

/** Just enough of an element: what is written as text, and no way to write markup. */
class Fake {
  textContent = '';
  className = '';
  title = '';
  type = '';
  value = '';
  readonly dataset: Record<string, string> = {};
  children: Fake[] = [];
  private readonly heard: [string, (event: object) => void][] = [];
  setAttribute(): void {}
  addEventListener(type: string, listener: (event: object) => void): void {
    this.heard.push([type, listener]);
  }
  /** Runs what listens to `type`. */
  fire(type: string): void {
    for (const [name, listener] of this.heard) if (name === type) listener({});
  }
  append(...nodes: Fake[]): void {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes: Fake[]): void {
    this.children = nodes;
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

const had = Object.getOwnPropertyDescriptor(globalThis, 'document');
before(() => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    // No block of texts: every word reads as its key.
    value: { createElement: () => new Fake(), getElementById: () => null },
  });
});
after(() => {
  if (had) Object.defineProperty(globalThis, 'document', had);
  else Reflect.deleteProperty(globalThis, 'document');
});

function setup() {
  const bar = new Fake();
  const count = new Fake();
  const rows = new Fake();
  const list = new Fake();
  const said = new Fake();
  const renamed: string[] = [];
  const element = (one: Fake) => one as unknown as HTMLElement;
  list.append(said);
  const people = mountGuestPeople({
    bar: element(bar),
    count: element(count),
    list: element(list),
    rows: element(rows),
    said: element(said),
    show: async () => true,
    rename: (name) => renamed.push(name),
  });
  const field = list.children[0]?.children[1] as Fake;
  /** What the guest leaves in the field of their name. */
  const change = (value: string): void => {
    field.value = value;
    field.fire('change');
  };
  return { people, bar, count, rows, said, renamed, field, change };
}

const texts = (node: Fake): string[] => [node.textContent, ...node.children.flatMap(texts)];

const person = (id: string, name: string, tone: number): Person => ({
  id,
  name,
  tone,
  state: 'here',
});

test('every hostile name is text in the list', () => {
  for (const [kind, name] of Object.entries(HOSTILE)) {
    const { people, rows } = setup();
    people.paint([person('a', name, 1)], 'me');
    assert.ok(texts(rows).includes(name), kind);
  }
});

test("the word of the host stands in the host's row and in nobody else's", () => {
  const { people, rows } = setup();
  const lines = (): string[][] => rows.children.map(texts);
  const nina = person('host', 'Nina', 0);
  people.paint([nina, person('t', 'Tom', 2)], 'me');
  assert.ok(lines()[0]?.includes('comments.hostHere'));
  assert.ok(lines()[1]?.includes('guest.here'));
  assert.ok(!lines()[1]?.includes('comments.hostHere'));
  people.paint([{ ...nina, state: 'away' }], 'me');
  assert.ok(lines()[0]?.includes('comments.hostAway'));
});

/** The buttons at the end of a row. */
const actions = (row: Fake | undefined): Fake[] =>
  row?.children.find((child) => child.className === 'share-do')?.children ?? [];

test("Follow stands in the host's row ahead of Show, and in nobody else's", () => {
  const { people, rows } = setup();
  people.paint([person('host', 'Nina', 0), person('t', 'Tom', 2)], 'me');
  const [host, other] = rows.children.map(actions);
  assert.deepEqual(
    host?.map((button) => button.textContent),
    ['guest.follow', 'guest.show'],
  );
  assert.equal(host?.[0], people.follow as unknown as Fake);
  assert.deepEqual(
    other?.map((button) => button.textContent),
    ['guest.show'],
  );
});

test("the host's row drawn again holds the same Follow; a host who is away has none", () => {
  const { people, rows } = setup();
  const nina = person('host', 'Nina', 0);
  people.paint([nina], 'me');
  const first = rows.children[0];
  people.paint([{ ...nina, name: 'Nora' }], 'me');
  assert.notEqual(rows.children[0], first);
  assert.equal(actions(rows.children[0])[0], people.follow as unknown as Fake);
  people.paint([{ ...nina, state: 'away' }], 'me');
  assert.deepEqual(actions(rows.children[0]), []);
});

test('a host whose name is that word has it once', () => {
  const { people, rows } = setup();
  // With no block of texts the word reads as its key.
  people.paint([person('host', 'comments.host', 0)], 'me');
  const line = texts(rows.children[0] as Fake);
  assert.ok(line.includes('guest.here'));
  assert.ok(!line.includes('comments.hostHere'));
});

test('the field holds your name, and a new one goes out as its letters', () => {
  const { people, field, renamed, change } = setup();
  people.paint([person('host', 'Nina', 0), person('me', 'Anna', 1)], 'me');
  assert.equal(field.value, 'Anna');
  change('Ba sia 2');
  assert.deepEqual(renamed, ['Basia']);
  assert.equal(field.value, 'Basia');
});

/** A page whose list has the host and you, called Anna. */
function joined() {
  const page = setup();
  const list = (mine: string): void =>
    page.people.paint([person('host', 'Nina', 0), person('me', mine, 1)], 'me');
  list('Anna');
  return { ...page, list };
}

test('an empty or same name puts yours back and goes nowhere', () => {
  const { field, said, renamed, change } = joined();
  for (const name of ['', '42', 'Anna']) {
    change(name);
    assert.equal(field.value, 'Anna', name);
    assert.equal(said.textContent, '', name);
  }
  assert.deepEqual(renamed, []);
});

test('a refused name is said at the next list, and yours is back', () => {
  const { field, said, renamed, change, list } = joined();
  change('Piotr');
  assert.deepEqual(renamed, ['Piotr']);
  list('Anna');
  assert.equal(said.textContent, 'guest.name.taken');
  assert.equal(field.value, 'Anna');
});

test('a name the room took over leaves the line empty', () => {
  const { field, said, change, list } = joined();
  change('Basia');
  list('Basia');
  assert.equal(said.textContent, '');
  assert.equal(field.value, 'Basia');
});

test('a list that came in between leaves nothing wrong behind, the field focused or not', () => {
  const { field, said, change, list } = joined();
  const page = globalThis.document as unknown as { activeElement?: Fake };
  page.activeElement = field;
  change('Basia');
  list('Anna');
  list('Basia');
  delete page.activeElement;
  assert.equal(said.textContent, '');
  assert.equal(field.value, 'Basia');
});

test('the host is first and You last; a row that did not change keeps its node', () => {
  const { people, bar, count, rows } = setup();
  const all = [person('me', 'Anna', 1), person('t', 'Tom', 2), person('host', 'Nina', 0)];
  people.paint(all, 'me');
  const before = [...rows.children];
  assert.equal(count.textContent, '3');
  assert.equal(bar.children.length, 3);
  assert.ok(texts(rows.children[2] as Fake).includes('guest.you'));
  assert.ok(texts(rows.children[2] as Fake).includes('A'));
  // You cannot be shown to yourself; somebody else who is here can.
  assert.ok(!texts(rows.children[2] as Fake).includes('guest.show'));
  assert.ok(texts(rows.children[1] as Fake).includes('guest.show'));
  const away: Person = { ...person('t', 'Tom', 2), state: 'away' };
  people.paint([all[0] as Person, away, all[2] as Person], 'me');
  assert.equal(rows.children[0], before[0]);
  assert.notEqual(rows.children[1], before[1]);
  assert.ok(!texts(rows.children[1] as Fake).includes('guest.show'));
});
