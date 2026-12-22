// The Sections tab drawn on a stand-in document: which groups are open, and a tile's picture.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PaletteSection } from '../../../../../client/studio/edit/insert/rules.ts';
import { sectionGroups } from '../../../../../client/studio/edit/insert/section-groups.ts';
import { tileView } from '../../../../../client/studio/edit/insert/tile.ts';
import { standing } from '../../../frame/fake-page.ts';

/** An element that keeps what was put into it; nothing is laid out. */
class Made {
  tag: string;
  className = '';
  textContent = '';
  title = '';
  src = '';
  open = false;
  children: Made[] = [];
  listeners = new Map<string, () => void>();
  classList = { add: (): void => undefined, toggle: (): void => undefined };

  constructor(tag: string) {
    this.tag = tag;
  }

  setAttribute(): void {}

  append(...nodes: Made[]): void {
    this.children.push(...nodes);
  }

  replaceChildren(...nodes: Made[]): void {
    this.children = nodes;
  }

  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, listener);
  }

  all(): Made[] {
    return [this, ...this.children.flatMap((child) => child.all())];
  }
}

const make = (tag: string): Made => new Made(tag);
const PAGE = {
  document: { createElement: make, createElementNS: (_: string, tag: string) => make(tag) },
};

const made = (value: unknown): Made => {
  assert.ok(value instanceof Made);
  return value;
};

const section = (slug: string, title: string, id: string): PaletteSection => ({
  slug,
  title,
  section: id,
  purpose: 'Lead.',
  picture: null,
});

const SECTIONS = [
  section('fresh', 'Fresh page', 'top-bar'),
  section('fresh', 'Fresh page', 'hero'),
  section('old', 'Old page', 'top-bar'),
  section('older', 'Older page', 'hero'),
];

const tile = ({ section: id }: PaletteSection): HTMLLIElement =>
  tileView(id, { hint: null, disabled: false, part: false, preview: { kind: 'none' } }).li;

/** The groups as the pane draws them. */
const draw = (sections: PaletteSection[], opened: Map<string, boolean>, searching = false) =>
  standing(PAGE, () => sectionGroups(sections, opened, searching, tile).map(made));

/** The person folds or opens a group: the browser flips it and tells. */
function press(group: Made | undefined): void {
  assert.ok(group);
  group.open = !group.open;
  group.listeners.get('toggle')?.();
}

const states = (groups: Made[]): boolean[] => groups.map((group) => group.open);

test('a group per draft in the order given, with its title and count, the first open', () => {
  const groups = draw(SECTIONS, new Map());
  assert.deepEqual(
    groups.map((group) => {
      const [line, list] = group.children;
      return [...(line?.children.slice(0, 2).map((one) => one.textContent) ?? []), list?.tag];
    }),
    [
      ['Fresh page', '2', 'ul'],
      ['Old page', '1', 'ul'],
      ['Older page', '1', 'ul'],
    ],
  );
  assert.deepEqual(states(groups), [true, false, false]);
});

test('a search opens every group with a hit, and clearing it puts the groups back', () => {
  const opened = new Map<string, boolean>();
  const before = draw(SECTIONS, opened);
  press(before[0]);
  press(before[2]);
  const hits = draw(SECTIONS.slice(2), opened, true);
  assert.deepEqual(states(hits), [true, true]);
  // A group folded among the hits is folded for that search only.
  press(hits[1]);
  assert.deepEqual(states(draw(SECTIONS, opened)), [false, false, true]);
});

test("a section's tile shows its picture, and its name in the box when there is none", () => {
  const drawn = (src: string | null) =>
    standing(PAGE, () =>
      made(
        tileView('Top bar', {
          hint: 'Lead. (from fresh)',
          disabled: false,
          part: false,
          preview: src === null ? { kind: 'none' } : { kind: 'image', src },
        }).button,
      ),
    );
  const pictured = drawn('/TopBar.webp');
  assert.equal(pictured.title, 'Top bar: Lead. (from fresh)');
  assert.deepEqual(
    pictured.all().map((one) => [one.className, one.src || one.textContent]),
    [
      ['insert-tile', ''],
      ['insert-tv', ''],
      ['insert-tv-img', '/TopBar.webp'],
      ['insert-name', 'Top bar'],
    ],
  );
  const plain = drawn(null).all();
  assert.equal(plain.find((one) => one.className === 'insert-tv-name')?.textContent, 'Top bar');
});
