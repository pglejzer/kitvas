// A member the look calls with an argument that is no literal (what another call returns, an
// input) cannot be asked by a call of the run's own. The run is asked to keep each call the
// package's own render made of it instead, by its arguments; the calls of every example join, but
// for one the examples answer differently; and the skeleton answers each by its arguments, so the
// copy draws what the package drew wherever its view works out the same arguments.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import { readsOf } from '../../../../src/compile/domain/back/reads.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  attribute,
  call,
  classOn,
  component,
  componentOf,
  element,
  input,
  irOf,
  literal,
  member,
  noValues,
  open,
  prop,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

const JOIN_SOURCE = "_join(...names) { return names.filter(Boolean).join(' '); }";

/** A tag whose look joins what another member answers for a part with a name of its own. */
const TAG = component('Tag', {
  host: {
    classes: ['wd-tag'],
    bound: [
      attribute(
        'data-look',
        call(open('_join'), call(open('_part'), literal('root')), literal('wd-on')),
      ),
    ],
  },
  template: [element('span', 'wd-tag__text')],
  open: [
    member('_join', 'attribute', true, { sets: 'data-look', where: 'host', source: JOIN_SOURCE }),
    member('_part', 'attribute', true, {
      sets: 'data-look',
      where: 'host',
      source: '_part(name) { return this.names[name]; }',
    }),
  ],
});

/** A pane whose look joins a name with an input; compact by that input, so it has two examples. */
const PANE = component('Pane', {
  host: {
    classes: ['wd-pane'],
    bound: [
      classOn('wd-pane--compact', prop('compact')),
      attribute('data-look', call(open('_join'), literal('wd-pane'), prop('compact'))),
    ],
  },
  props: [input('compact', 'boolean', 'false')],
  open: [
    member('_join', 'attribute', true, { sets: 'data-look', where: 'host', source: JOIN_SOURCE }),
  ],
  styles: ['.wd-pane--compact { gap: 0; }'],
});

const skeletonIn = (compiled: Compiled, name: string): string =>
  compiled.files.find((file) => file.path === `components/${name}.behaviour.ts`)?.text ?? '';

test('a member called with an argument that is no literal is asked by the calls the render makes of it', () => {
  // Failed while such a member was asked nothing: only `_part` was in the list.
  assert.deepEqual(readsOf(TAG), [
    { member: '_join', fields: [], args: null, as: '_join(...)', calls: true },
    { member: '_part', fields: [], args: ['root'], as: '_part' },
  ]);
  const [atRest] = componentOf(describeIr(irOf([TAG]), noValues), 'Tag').examples;
  assert.deepEqual(atRest?.mount.reads, readsOf(TAG));
});

test('the skeleton answers a kept call by its arguments, and the copy draws what the package drew', async () => {
  const html = `<div class="wd-tag" data-look="wd-tag wd-on" ${SCOPE_MARK}="Tag"><span class="wd-tag__text"></span></div>`;
  const values = { '_join(...)': { '["wd-tag","wd-on"]': 'wd-tag wd-on' }, _part: 'wd-tag' };
  const compiled = describeIr(irOf([TAG]), noValues, (name): Drawn | undefined =>
    name === 'Tag' ? { html: `${html}\n`, values } : undefined,
  );
  const [atRest] = componentOf(compiled, 'Tag').examples;
  assert.ok(atRest !== undefined, 'Tag has an example');
  // Failed while the skeleton answered `_join` with undefined: the copy drew no `data-look`.
  const copy = await drawCopy(compiled, 'Tag', atRest);
  assert.ok(sameMarkup(copy, html), `copy:    ${copy}\npackage: ${html}`);
});

test('the calls every example kept join, but for one the examples answer differently', () => {
  const kept = [
    { '["wd-pane",false]': 'wd-pane', '["wd-pane"]': 'early' },
    { '["wd-pane",true]': 'wd-pane wd-pane--compact', '["wd-pane"]': 'late' },
  ];
  const compiled = describeIr(irOf([PANE]), noValues, (name, index): Drawn | undefined => {
    const calls = kept[index];
    if (name !== 'Pane' || calls === undefined) return undefined;
    const compact = index === 1 ? ' wd-pane--compact' : '';
    return {
      html: `<div class="wd-pane${compact}" ${SCOPE_MARK}="Pane"></div>\n`,
      values: { '_join(...)': calls },
    };
  });
  assert.equal(componentOf(compiled, 'Pane').examples.length, kept.length);
  const text = skeletonIn(compiled, 'Pane');
  const joined = {
    '["wd-pane",false]': 'wd-pane',
    '["wd-pane",true]': 'wd-pane wd-pane--compact',
  };
  // Failed while the skeleton held `(..._args: unknown[]): unknown => undefined` for `_join`.
  assert.ok(text.includes(`(${JSON.stringify(joined)} as Record<string, unknown>)`), text);
  assert.doesNotMatch(text, /early|late/);
});

test('a member no example kept a call of answers nothing, and is not said to be measured', () => {
  const compiled = describeIr(irOf([TAG]), noValues, (name): Drawn | undefined =>
    name === 'Tag'
      ? {
          html: `<div class="wd-tag" ${SCOPE_MARK}="Tag"><span class="wd-tag__text"></span></div>\n`,
          values: { '_join(...)': {}, _part: 'wd-tag' },
        }
      : undefined,
  );
  const lines = skeletonIn(compiled, 'Tag').split('\n');
  const at = lines.findIndex((line) => line.startsWith('    _join: '));
  assert.equal(lines[at], '    _join: (..._args: unknown[]): unknown => undefined,');
  assert.doesNotMatch(lines[at - 1] ?? '', /measured/i);
});
