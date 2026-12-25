// A part that stands in a component a parent fills with other parts: a bar that draws its strip only
// once it holds tabs draws nothing of a note that stands in it alone. So the note's mount also holds
// it beside three of those parts, which the run stands where the bar drew no area (`held`). Held so
// by the run, its copy stands beside the same three. One of the parts themselves has no such stand.
// The components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import { component, componentOf, element, irOf, noValues } from '../../fixtures/ir.ts';

const shaped = (name: string, tag: string, stand: Partial<IrComponent['stand']>): IrComponent => {
  const made = component(name, {
    selector: tag,
    host: { tags: [tag], classes: [tag] },
    template: [element('i', `${tag}__in`, [])],
  });
  return { ...made, stand: { ...made.stand, ...stand } };
};

/** A bar that draws the template of each tab it holds, a tab, and a note that stands in the bar. */
const BAR = shaped('Bar', 'wd-bar', { drawsTemplatesOf: 'Tab' });
const TAB = shaped('Tab', 'wd-tab', { inside: 'Bar' });
const NOTE = shaped('Note', 'wd-note', { inside: 'Bar' });

function atRest(name: string, drawn?: Drawn): CompiledExample {
  const of = (one: string, index: number): Drawn | undefined =>
    one === name && index === 0 ? drawn : undefined;
  const described = componentOf(describeIr(irOf([BAR, TAB, NOTE]), noValues, of), name);
  const found = described.examples.find((example) => example.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

const TABS = '<wd-tab>Tab 1</wd-tab><wd-tab>Tab 2</wd-tab><wd-tab>Tab 3</wd-tab>';
const HELD = `<wd-bar>${TABS}<wd-note data-kv-scope="Note"></wd-note></wd-bar>`;

// Failed while the note stood in the bar alone only: with no tab the bar drew nothing, and the run
// refused the example.
test('a part in a component filled with other parts is also mounted beside them', () => {
  const { mount } = atRest('Note');
  assert.equal(mount.markup, '<wd-bar><wd-note data-kv-scope="Note"></wd-note></wd-bar>');
  assert.equal(mount.held?.markup, HELD);
  assert.deepEqual(
    mount.held?.imports.map((one) => one.name),
    ['Note', 'Bar', 'Tab'],
  );
});

test('held so by the run, its copy stands beside the same parts', () => {
  const note = atRest('Note', { html: HELD, values: {}, whole: true, held: true });
  assert.equal(note.code, '<Bar><Tab>Tab 1</Tab><Tab>Tab 2</Tab><Tab>Tab 3</Tab><Note /></Bar>');
  assert.deepEqual([...note.imports].sort(), ['Bar', 'Note', 'Tab']);
});

test('one of the parts the component is filled with has no such stand', () => {
  assert.equal(atRest('Tab').mount.held, undefined);
});
