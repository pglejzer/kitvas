// How the run stands what shows nothing until something opens it. One an input shows through a
// method of its class stands without that input, marked with the method, and its copy is given the
// input; each holds a text in the inputs made for one. A component a directive makes stands as that
// directive's own example, held whole there, and so does its copy. The components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  ENTRY,
  element,
  input,
  irOf,
  member,
  noValues,
  open,
  prop,
  slot,
} from '../../fixtures/ir.ts';

/** A drawer its input `shown` opens, by its method `open`, with a heading. */
const DRAWER = component('Drawer', {
  selector: 'wd-drawer',
  host: { tags: ['wd-drawer'], classes: ['wd-drawer'] },
  props: [input('shown', 'boolean', 'false'), input('heading', 'unknown')],
  slots: CHILDREN,
  template: [element('div', 'wd-drawer__box', [{ kind: 'value', expr: prop('heading') }, slot()])],
  stand: {
    from: ENTRY,
    opens: ['<wd-drawer'],
    gives: { shown: [' [shown]="', '"'], heading: [' [heading]="', '"'] },
    inside: null,
    trigger: null,
    call: 'open',
    shows: 'shown',
    texts: ['heading'],
  },
});

/** A directive whose class makes the hint, and the hint, which shows the title it is handed. */
const HINT_MARK = component('HintMark', {
  selector: '[wdHint]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: [] },
  props: [input('title', 'unknown')],
  stand: {
    from: ENTRY,
    opens: ['<div wdHint'],
    gives: { title: [' [wdHintTitle]="', '"'] },
    inside: null,
    texts: ['title'],
  },
});
const HINT = component('Hint', {
  selector: 'wd-hint',
  host: { tags: ['wd-hint'] },
  template: [element('p', 'wd-hint__text', [{ kind: 'value', expr: open('wording') }])],
  open: [member('wording', 'text', true, { source: 'wording = null' })],
  stand: {
    from: ENTRY,
    opens: ['<wd-hint'],
    gives: {},
    inside: null,
    trigger: null,
    within: 'HintMark',
  },
});

const examplesIn = (
  name: string,
  drawn?: (name: string, index: number) => Drawn | undefined,
): CompiledExample[] =>
  componentOf(describeIr(irOf([DRAWER, HINT_MARK, HINT]), noValues, drawn), name).examples;

test('one an input opens stands without that input, marked with the method the run calls and no event, given its texts', () => {
  const [first, ...others] = examplesIn('Drawer');
  assert.equal(others.length, 0);
  // Failed while the mount bound the input: it opened as it was mounted, and the call drew nothing.
  assert.equal(
    first?.mount.markup,
    `<wd-drawer [heading]="'heading'" data-kv-open="open" data-kv-scope="Drawer">Drawer</wd-drawer>`,
  );
  // The copy has no such method to call: the input opens it.
  assert.equal(first?.code, '<Drawer shown heading={"heading"}>Drawer</Drawer>');
});

test("a component a directive makes stands as that directive's own example, its text and its label with it, held whole there", () => {
  const [mark] = examplesIn('HintMark');
  const [hint] = examplesIn('Hint');
  assert.equal(hint?.mount.markup, `<div wdHint [wdHintTitle]="'title'">Hint mark</div>`);
  assert.equal(
    hint?.mount.markup,
    mark?.mount.markup.replace(' data-kv-scope="HintMark"', () => ''),
  );
  // Failed while only a view that draws a named template held its part: the hint, closed, was
  // sought in what the directive drew, and there was none.
  assert.deepEqual(hint?.mount.held, {
    markup: hint?.mount.markup,
    imports: [
      { name: 'Hint', from: ENTRY },
      { name: 'HintMark', from: ENTRY },
    ],
  });
});

test("held whole in the directive, its copy is the directive's example", () => {
  const html = '<div wdhint="">Hint mark</div>';
  const [hint] = examplesIn('Hint', (name, index) =>
    name === 'Hint' && index === 0 ? { html, values: {}, whole: true, held: true } : undefined,
  );
  assert.equal(hint?.code, '<HintMark title={"title"}>Hint mark</HintMark>');
  assert.deepEqual(hint?.imports, ['HintMark']);
});
