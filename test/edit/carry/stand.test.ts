// An element carried into a thing stands in its ancestors from its own function (`standOf`):
// each ancestor's opening tag with its attributes, every child but the one on the way dropped,
// and an attribute that reads a name the thing cannot bind written as the value the page had.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlaceRead } from '../../../src/edit/domain/carry/literals.ts';
import { standOf } from '../../../src/edit/domain/carry/stand.ts';

const KIT: ReadonlySet<string> = new Set(['Bar', 'Field', 'Tab', 'Text', 'Tip']);

/** `standOf` of the element whose `<` is the first `element` of `text`, as a part (no draft props). */
function stand(text: string, element: string, reads: PlaceRead[] = []) {
  const at = text.indexOf(element);
  assert.ok(at >= 0, `${element} is not there`);
  return standOf({ text, at, reads, kitNames: KIT, drawnWith: [] });
}

/** A skeleton that must be there: its two halves. */
function skeleton(made: ReturnType<typeof standOf>): { open: string; close: string } {
  assert.ok(made !== null && !('refused' in made), JSON.stringify(made));
  return made;
}

const PANEL = [
  'export function Panel(p: { title: string }) {',
  '  return (',
  '    <div className="panel" role="group">',
  '      <h2>{p.title}</h2>',
  '      <ul className="panel__list">',
  '        <li className="panel__item">',
  '          <span>One</span>',
  '          <em>Two</em>',
  '        </li>',
  '        <li className="panel__item">Three</li>',
  '      </ul>',
  '    </div>',
  '  );',
  '}',
  '',
].join('\n');

test("an element's ancestors in its own function become its skeleton: their attributes stay, their other children go", () => {
  assert.deepEqual(skeleton(stand(PANEL, '<em>')), {
    open: '<div className="panel" role="group"><ul className="panel__list"><li className="panel__item">',
    close: '</li></ul></div>',
  });
});

const TABS = [
  "import { Bar, Tab } from '@kit';",
  '',
  'const GAP = 4;',
  '',
  'export function Tabs(p: { view: string; pick: (view: string) => void }) {',
  '  return (',
  '    <section className="tabs">',
  '      <Bar size="small" selected={p.view} onPick={p.pick} gap={GAP}>',
  '        <Tab value="mail">Mail</Tab>',
  '        <Tab value="people">People</Tab>',
  '      </Bar>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

test('an attribute that reads a name the thing lacks is the literal `around` gives, a function is null', () => {
  const bar = TABS.indexOf('<Bar');
  const reads: PlaceRead[] = [{ at: bar, slot: 'selected', value: 'people' }];
  // A module const can come along, so it stays as written; a prop of the part cannot.
  assert.deepEqual(skeleton(stand(TABS, '<Tab value="people">', reads)), {
    open: '<section className="tabs"><Bar size="small" selected="people" onPick={null} gap={GAP}>',
    close: '</Bar></section>',
  });
});

test('a root of its function has no skeleton', () => {
  assert.equal(stand(PANEL, '<div'), null);
  assert.equal(stand(TABS, '<section'), null);
});

const FORM = [
  "import type { ReactNode } from 'react';",
  "import { Field, Text, Tip } from '@kit';",
  '',
  'export function Form(p: { hint?: ReactNode; note: string }) {',
  '  return (',
  '    <div className="form">',
  '      <Field label="Name" hint={p.hint ?? <Tip text="Short" />} note={p.note}>',
  '        <Text>Body</Text>',
  '      </Field>',
  '    </div>',
  '  );',
  '}',
  '',
].join('\n');

test("an element that is a prop's JSX value stands in that prop, once", () => {
  // The prop holds the element alone, written between the halves; the holder's children go.
  assert.deepEqual(skeleton(stand(FORM, '<Tip')), {
    open: '<div className="form"><Field label="Name" hint={',
    close: '} note={null}></Field></div>',
  });
});
