// The discs of the people: a name is text alone, and its disc holds its first letter.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { disc, paintDiscs } from '../../../../client/studio/share/discs.ts';
import type { Person } from '../../../../src/shared/values/share.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';

/** Just enough of an element: what is written as text, and no way to write markup. */
class Fake {
  textContent = '';
  className = '';
  title = '';
  readonly dataset: Record<string, string> = {};
  readonly attributes = new Map<string, string>();
  children: Fake[] = [];
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  append(...nodes: Fake[]): void {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes: Fake[]): void {
    this.children = nodes;
  }
  set innerHTML(_value: string) {
    throw new Error('markup');
  }
}

const had = Object.getOwnPropertyDescriptor(globalThis, 'document');
before(() => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => new Fake() },
  });
});
after(() => {
  if (had) Object.defineProperty(globalThis, 'document', had);
  else Reflect.deleteProperty(globalThis, 'document');
});

const person = (name: string, tone: number): Person => ({ id: name, name, tone, state: 'here' });

const paint = (people: Person[]): Fake[] => {
  const slot = new Fake();
  paintDiscs(slot as unknown as HTMLElement, people);
  return slot.children;
};

test('every hostile name is drawn as text', () => {
  for (const [kind, name] of Object.entries(HOSTILE)) {
    const [one] = paint([person(name, 1)]);
    assert.ok(one, kind);
    assert.equal(one.title, name, kind);
    assert.equal(one.children[1]?.textContent, name, kind);
  }
});

test('a disc holds one letter, a whole one', () => {
  const letter = (name: string): string | null => disc(name).textContent;
  assert.equal(letter('anna'), 'A');
  assert.equal(letter('\u{20000}a'), '\u{20000}');
});

test('the host comes first, each on their tone, with their state', () => {
  const [first, second] = paint([
    person('anna', 2),
    { ...person('nina', 0), state: 'away' as const },
  ]);
  assert.equal(first?.children[0]?.dataset.tone, '0');
  assert.equal(first?.dataset.state, 'away');
  assert.equal(second?.children[0]?.dataset.tone, '2');
});
