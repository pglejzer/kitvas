// A state the view reads, whose source gives a value at rest, which the package's code may set
// before its first draw (from the date of the day, from what it is given). Every example asks it of
// the package's instance. When the package drew every example and each held one value, the copy's
// behaviour starts the state there, marked as measured; otherwise it starts at its value at rest,
// as before: the copy draws no value the package did not draw.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  classOn,
  component,
  componentOf,
  element,
  input,
  irOf,
  member,
  noValues,
  open,
  prop,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** A stamp: lit by one state and titled by another, each empty at rest; compact by a prop. */
const STAMP = component('Stamp', {
  selector: 'wd-stamp',
  host: {
    tags: ['wd-stamp'],
    classes: ['wd-stamp'],
    bound: [
      classOn('wd-stamp--lit', open('_lit', false)),
      classOn('wd-stamp--compact', prop('compact')),
    ],
  },
  props: [input('compact', 'boolean', 'false')],
  template: [element('span', 'wd-stamp__title', [{ kind: 'value', expr: open('_title', '') }])],
  open: [
    member('_lit', 'class', false, {
      sets: 'wd-stamp--lit',
      where: 'host',
      source: '_lit = signal(false)',
    }),
    member('_title', 'text', false, { source: "_title = signal('')" }),
  ],
  styles: ['.wd-stamp--lit { color: #0a6; }', '.wd-stamp--compact { padding: 2px; }'],
});

/** What the package drew of each example: its instance held `values(index)`. */
const compiledWith = (values: (index: number) => Record<string, unknown> | undefined): Compiled =>
  describeIr(irOf([STAMP]), noValues, (name, index): Drawn | undefined => {
    const held = values(index);
    if (name !== 'Stamp' || held === undefined) return undefined;
    const title = typeof held._title === 'string' ? held._title : '';
    return {
      html: `<wd-stamp ${SCOPE_MARK}="Stamp" class="wd-stamp wd-stamp--lit"><span class="wd-stamp__title">${title}</span></wd-stamp>\n`,
      values: held,
    };
  });

const read = (name: string) => ({ member: name, fields: [], args: null, as: name });

function titled(compiled: Compiled, title: string): CompiledExample {
  const found = componentOf(compiled, 'Stamp').examples.find((one) => one.title === title);
  assert.ok(found, `Stamp has an example "${title}"`);
  return found;
}

const behaviourOf = (compiled: Compiled): string =>
  compiled.files.find((file) => file.path === 'components/Stamp.behaviour.ts')?.text ?? '';

test('every example asks each state the view reads, after the props it leaves', () => {
  const compiled = compiledWith(() => undefined);
  assert.deepEqual(titled(compiled, 'At rest').mount.reads, [
    read('compact'),
    read('_lit'),
    read('_title'),
  ]);
  for (const example of componentOf(compiled, 'Stamp').examples)
    assert.deepEqual(
      example.mount.reads.filter((one) => one.member.startsWith('_')),
      [read('_lit'), read('_title')],
      example.title,
    );
});

test('a state every example held alike starts there in the copy, marked as measured', async () => {
  const compiled = compiledWith(() => ({ _lit: true, _title: 'May 2026' }));
  const behaviour = behaviourOf(compiled);
  assert.match(behaviour, /_lit: true as unknown,/);
  assert.match(behaviour, /_title: "May 2026" as unknown,/);
  assert.match(behaviour, /Measured in the package's own render, the same in every example\./);
  assert.doesNotMatch(behaviour, /A state, at rest as here\./);
  const copy = await drawCopy(compiled, 'Stamp', titled(compiled, 'At rest'));
  const expected =
    '<wd-stamp class="wd-stamp wd-stamp--lit"><span class="wd-stamp__title">May 2026</span></wd-stamp>';
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
});

test('a state the examples held differently, or one the package did not draw, starts at its value at rest', () => {
  const differing = compiledWith((index) => ({
    _lit: true,
    _title: index === 0 ? 'May 2026' : 'June 2026',
  }));
  const behaviour = behaviourOf(differing);
  assert.match(behaviour, /_lit: true as unknown,/);
  assert.match(
    behaviour,
    /A state, at rest as here\. In the source: _title = signal\(''\) \*\/\n\s+_title: "" as unknown,/,
  );

  const partly = behaviourOf(compiledWith((index) => (index === 0 ? { _lit: true } : undefined)));
  assert.match(partly, /_lit: false as unknown,/);
  assert.match(partly, /_title: "" as unknown,/);
});
