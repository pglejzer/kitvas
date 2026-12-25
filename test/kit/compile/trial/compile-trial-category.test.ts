// `trialKit`, the category a drawing names: a component whose category the types left open (written
// `display`) takes what its chosen example drew: its first element's tag and role, else a field among
// its host elements. A category the entry already holds, and one the drawing names nothing for, stay.
// The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../src/compile/index.ts';
import { categoryOf, drawnCategory } from '../../../../src/kit/domain/compiled-entry.ts';
import { kitText } from '../fixtures.ts';
import {
  describedOf,
  drawing,
  npmProject,
  type Page,
  piece,
  THREW,
  trial,
} from './trial-fixtures.ts';

/** A component whose category the compile left open. */
const open = (name: string, extra: Partial<DescribedComponent> = {}): DescribedComponent => ({
  ...piece(name, `${name} words`),
  open: ['category'],
  ...extra,
});

/** The category each component of the kit holds as kit.json stands. */
const categoriesOf = (project: string): Record<string, string> =>
  Object.fromEntries(
    (
      JSON.parse(kitText(project, 'kit.json')) as { components: Record<string, string>[] }
    ).components.map((one) => [one.name, one.category]),
  );

const PANE = open('Pane');
const NAV = open('Nav');
const HEADING = open('Heading');
const FIELD = open('Field');
const PLAIN = open('Plain');
const KEPT = open('Kept', { host: { tags: ['button'], role: null } });

/** What each invented component's page tells of it; the code of a page names the one it draws. */
const answer = ({ code }: Page) => {
  if (code.includes('<Pane')) return { roles: { Pane: 'dialog' } };
  if (code.includes('<Nav')) return { rendered: { Nav: 'nav' } };
  if (code.includes('<Heading')) return { rendered: { Heading: 'h2' } };
  if (code.includes('<Field')) {
    return { rendered: { Field: 'div' }, hosts: { Field: ['div', 'input'] } };
  }
  if (code.includes('<Plain')) return { rendered: { Plain: 'div' }, hosts: { Plain: ['div'] } };
  // Its entry says `action`: the drawing's role is no business of it.
  return { roles: { Kept: 'dialog' } };
};

test('a component left open as display takes the category its drawing names: a role, a tag, a field', async () => {
  const all = [PANE, NAV, HEADING, FIELD, PLAIN];
  const project = npmProject(all);
  const { draw } = drawing(answer);
  const report = await trial(project, describedOf(all), draw);
  assert.deepEqual(categoriesOf(project), {
    Pane: 'overlay',
    Nav: 'navigation',
    Heading: 'typography',
    Field: 'input',
    // Nothing named a category: it stays as the compile wrote it.
    Plain: 'display',
  });
  assert.deepEqual(report.categorised, ['Pane', 'Nav', 'Heading', 'Field']);
});

test('an entry that holds another category than display keeps it, whatever the drawing names', async () => {
  const project = npmProject([KEPT]);
  const { draw } = drawing(answer);
  const report = await trial(project, describedOf([KEPT]), draw);
  assert.deepEqual(categoriesOf(project), { Kept: 'action' });
  assert.deepEqual(report.categorised, []);
});

test('a component whose place is not open keeps display, whatever the drawing names', async () => {
  const closed = { ...PANE, open: [] };
  const project = npmProject([closed]);
  const { draw } = drawing(answer);
  const report = await trial(project, describedOf([closed]), draw);
  assert.deepEqual(categoriesOf(project), { Pane: 'display' });
  assert.deepEqual(report.categorised, []);
});

test("a component drawn only in another's chosen example is read there", async () => {
  const outer = open('Outer');
  const inner = open('Inner');
  const project = npmProject([outer, inner]);
  // Every page that names Outer shows Inner as a heading; a page of Inner alone throws.
  const { draw } = drawing(({ code }: Page) =>
    code.includes('<Outer') ? { rendered: { Outer: 'div', Inner: 'h3' } } : THREW,
  );
  const report = await trial(project, describedOf([outer, inner]), draw);
  assert.deepEqual(categoriesOf(project), { Outer: 'display', Inner: 'typography' });
  assert.deepEqual(report.categorised, ['Inner']);
});

test('a component drawn as a button takes what every button takes, once; another does not', async () => {
  const asButton = [{ name: 'onClick', type: 'callback' as const }];
  const push = open('Push', { asButton });
  const pane = open('Pane', { asButton });
  const project = npmProject([push, pane]);
  const { draw } = drawing(({ code }: Page) => ({
    rendered: code.includes('<Push') ? { Push: 'button' } : { Pane: 'div' },
  }));
  const propsOf = () =>
    (
      JSON.parse(kitText(project, 'kit.json')) as {
        components: { name: string; props: { name: string }[] }[];
      }
    ).components.map((one) => [one.name, one.props.map((prop) => prop.name)]);
  const before = propsOf();
  for (const _ of ['first', 'again']) {
    await trial(project, describedOf([push, pane]), draw);
    assert.deepEqual(
      propsOf(),
      before.map(([name, props]) => [
        name,
        name === 'Push' ? [...(props ?? []), 'onClick'] : props,
      ]),
    );
  }
});

test('the tags that say a category by themselves, and no category for nothing', () => {
  const tagged = (tag: string) => categoryOf({ host: { tags: [tag], role: null }, controls: [] });
  assert.equal(tagged('nav'), 'navigation');
  assert.equal(tagged('dialog'), 'overlay');
  for (const tag of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'blockquote']) {
    assert.equal(tagged(tag), 'typography', tag);
  }
  assert.equal(tagged('div'), 'display');
  // The tag and the role decide first, then a field among the hosts; else undefined.
  assert.equal(drawnCategory('div', 'tablist', ['div', 'input']), 'navigation');
  assert.equal(drawnCategory('div', undefined, ['div', 'select']), 'input');
  assert.equal(drawnCategory('div', undefined, ['div', 'span']), undefined);
  assert.equal(drawnCategory(undefined, undefined, []), undefined);
});
