// The rules over the uses of a page: a press pass that a use ended early, a layer a use opened that
// is painted under the page, and a field the browser refuses once its form is filled.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UX_USES_RULES } from '../../../src/checks/domain/rules/ux-uses.ts';
import type { PressRead, RawFinding, VisitInput } from '../../../src/checks/index.ts';
import { node, page, text, visit } from './facts.ts';

function run(id: string, input: VisitInput) {
  const rule = UX_USES_RULES.find((candidate) => candidate.id === id);
  assert.ok(rule, `rule ${id} is in UX_USES_RULES`);
  return rule.run(input);
}

/** What a person reads of a finding: rule, severity, element, message and hint. */
const shape = (found: RawFinding[]) =>
  found.map((one) => [one.rule, one.severity, one.element, one.message, one.hint]);

/** A visit whose element `ks` is drawn by the kit component `component`. */
const inKit = (facts: VisitInput['facts'], ks: string, component: string) =>
  visit(facts, { seen: { components: new Map([[ks, component]]) } });

const read = (part: Partial<PressRead> = {}): PressRead => ({
  node: 0,
  kind: 'button',
  name: 'Department',
  effect: 'page',
  covered: false,
  overlapping: [],
  ...part,
});

test('press-stopped: a use that left the page is a review naming the control and how many were not used', () => {
  const ks = 'sections/Top:Button';
  const facts = page([node({ ks })], { pressLeft: { node: 0, name: 'Install', unused: 4 } });
  const expected = [
    [
      'ux/press-stopped',
      'review',
      ks,
      { key: 'checkRule.uxPressStopped', params: { name: 'Install', unused: 4 } },
      { key: 'checkHint.uxPressStopped', params: {} },
    ],
  ];
  assert.deepEqual(shape(run('ux/press-stopped', visit(facts))), expected);
  // A kit button the draft gave the address to: the draft owns what its press does.
  assert.deepEqual(shape(run('ux/press-stopped', inKit(facts, ks, 'Button'))), expected);
});

test('press-stopped: a pass that ran to its end gives nothing', () => {
  const facts = page([node({ ks: 'sections/Top:Button' })], { press: [read()] });
  assert.deepEqual(run('ux/press-stopped', visit(facts)), []);
});

test('covered-popup: a layer a use opened that the page paints over is a fix at its control', () => {
  const ks = 'sections/Employee:main/department/button';
  const facts = page([node({ ks })], { press: [read({ covered: true })] });
  assert.deepEqual(shape(run('ui/covered-popup', visit(facts))), [
    [
      'ui/covered-popup',
      'fix',
      ks,
      { key: 'checkRule.uiCoveredPopup', params: { name: 'Department' } },
      { key: 'checkHint.uiCoveredPopup', params: {} },
    ],
  ]);
});

test('covered-popup: a layer painted on top, or no layer, gives nothing', () => {
  const facts = page([node({ ks: 'sections/Employee:main/department/button' })], {
    press: [read(), read({ effect: 'none' }), read({ kind: 'choice', effect: 'own' })],
  });
  assert.deepEqual(run('ui/covered-popup', visit(facts)), []);
});

test('covered-popup: a layer of a kit component is a review the kit owns', () => {
  const ks = 'sections/Employee:Select';
  const facts = page([node({ ks })], { press: [read({ covered: true })] });
  const [found] = run('ui/covered-popup', inKit(facts, ks, 'Select'));
  assert.equal(found?.severity, 'review');
  assert.deepEqual(found?.hint, { key: 'checkHint.kitInternal', params: { component: 'Select' } });
});

test('overlap-after-use: a pair that newly overlaps is a review at the second text, naming the use', () => {
  const facts = page(
    [
      node({ ks: 'sections/Card:div/label', text: text('Sale') }),
      node({ ks: 'sections/Card:div/body', text: text('Cotton shirt') }),
    ],
    { press: [read({ name: 'Show more', overlapping: [[0, 1]] })] },
  );
  assert.deepEqual(shape(run('ui/overlap-after-use', visit(facts))), [
    [
      'ui/overlap-after-use',
      'review',
      'sections/Card:div/body',
      {
        key: 'checkRule.uiOverlapAfterUse',
        params: { name: 'Show more', first: 'Sale', second: 'Cotton shirt' },
      },
      { key: 'checkHint.uiOverlapAfterUse', params: {} },
    ],
  ]);
});

test('overlap-after-use: a use with no new pair gives nothing', () => {
  const facts = page([node({ ks: 'sections/Card:div' })], {
    press: [read(), read({ kind: 'choice' })],
  });
  assert.deepEqual(run('ui/overlap-after-use', visit(facts)), []);
});

test('overlap-after-use: text inside a kit component is a review the kit owns', () => {
  const ks = 'sections/Card:Badge';
  const facts = page([node({ ks: 'sections/Card:div' }), node({ ks })], {
    press: [read({ overlapping: [[0, 1]] })],
  });
  const [found] = run('ui/overlap-after-use', inKit(facts, ks, 'Badge'));
  assert.equal(found?.severity, 'review');
  assert.deepEqual(found?.hint, { key: 'checkHint.kitInternal', params: { component: 'Badge' } });
});

test('form-refused: a field the browser refuses is a fix with its constraint, in a kit component too', () => {
  const ks = 'sections/Register:DatePicker';
  const facts = page([node({ ks })], {
    refused: [{ node: 0, name: 'Date of birth', constraint: 'pattern' }],
  });
  const expected = [
    [
      'ux/form-refused',
      'fix',
      ks,
      { key: 'checkRule.uxFormRefused', params: { name: 'Date of birth', constraint: 'pattern' } },
      { key: 'checkHint.uxFormRefused', params: {} },
    ],
  ];
  assert.deepEqual(shape(run('ux/form-refused', visit(facts))), expected);
  // The draft passes the props that decide what the field takes (its pattern, its format).
  assert.deepEqual(shape(run('ux/form-refused', inKit(facts, ks, 'DatePicker'))), expected);
});

test('form-refused: a form the browser takes gives nothing', () => {
  const facts = page([node({ ks: 'sections/Register:DatePicker' })], { refused: [] });
  assert.deepEqual(run('ux/form-refused', visit(facts)), []);
});
