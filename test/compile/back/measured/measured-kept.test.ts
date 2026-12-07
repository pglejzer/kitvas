// What every part a component's code keeps held alike in the package's own render, for a member its
// drawing calls on each part that the copy's kept part does not give. The run reads that member of
// each part as a field, and calls it when it is a signal. When the package drew every example and
// every part of each held one value, the copy's kept part holds that value, marked as measured. A
// member the parts held differently gives nothing, as before: the copy draws no value the package
// did not draw.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import type { IrComponent, IrExpr, IrNode } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  classOn,
  component,
  componentOf,
  element,
  input,
  irOf,
  literal,
  local,
  member,
  method,
  noValues,
  open,
  slot,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** The segment of a field's path that stands for each item of a list. */
const EACH = '[]';

const field = (object: IrExpr, name: string): IrExpr => ({ kind: 'member', object, name });

/** A tab: its element draws nothing; the strip that keeps it draws a label for it. */
const STRIP_TAB = component('StripTab', {
  selector: 'wd-strip-tab',
  host: { tags: ['wd-strip-tab'], attributes: { hidden: '' } },
  props: [input('label', 'string', "''")],
  slots: CHILDREN,
  template: [slot()],
});

/** The label of the tab the strip's loop is at. */
const LABEL: IrNode = { kind: 'value', expr: field(local('tab'), 'label') };

/**
 * A strip that draws a label for each tab its code keeps, marked by what the strip's drawing calls
 * on each tab: its kind, compared with a text, and whether it is lit.
 */
const STRIP_DRAWN = component('Strip', {
  selector: 'wd-strip',
  host: { tags: ['wd-strip'], classes: ['wd-strip'] },
  template: [
    element('div', 'wd-strip__labels', [
      {
        kind: 'for',
        item: 'tab',
        of: open('_tabs'),
        named: {},
        children: [
          element('span', 'wd-strip__label', [LABEL], {
            bound: [
              classOn('wd-strip__label--number', {
                kind: 'binary',
                op: '===',
                left: method(local('tab'), 'kind'),
                right: literal('number'),
              }),
              classOn('wd-strip__label--lit', method(local('tab'), 'lit')),
            ],
          }),
        ],
        empty: [],
      },
    ]),
  ],
  open: [member('_tabs', 'list', true, { source: '_tabs = new QueryList()' })],
});

const STRIP: IrComponent = {
  ...STRIP_DRAWN,
  stand: {
    ...STRIP_DRAWN.stand,
    queried: { member: '_tabs', part: 'StripTab', content: null, index: null },
  },
};

/** Three tabs as the run read them: each of one kind, the first lit. */
const TABS = [true, false, false].map((lit, at) => ({
  label: `Strip tab ${at + 1}`,
  kind: 'number',
  lit,
}));

/** The strip's one example drawn by the package, holding `tabs`; none when `tabs` is undefined. */
const compiledWith = (tabs: unknown[] | undefined): Compiled =>
  describeIr(irOf([STRIP, STRIP_TAB]), noValues, (name, index): Drawn | undefined =>
    name === 'Strip' && index === 0 && tabs !== undefined
      ? {
          html: `<wd-strip ${SCOPE_MARK}="Strip" class="wd-strip"></wd-strip>\n`,
          values: { _tabs: tabs },
        }
      : undefined,
  );

function atRest(compiled: Compiled): CompiledExample {
  const found = componentOf(compiled, 'Strip').examples.find((one) => one.title === 'At rest');
  assert.ok(found, 'Strip has an example at rest');
  return found;
}

/** The labels of the strip's copy, given two tabs. */
async function labelsOf(compiled: Compiled): Promise<string> {
  const code =
    '<Strip><StripTab label="One">One</StripTab><StripTab label="Two">Two</StripTab></Strip>';
  const copy = await drawCopy(compiled, 'Strip', {
    ...atRest(compiled),
    code,
    imports: ['Strip', 'StripTab'],
  });
  const labels = /<div class="wd-strip__labels">[\s\S]*?<\/div>/.exec(copy)?.[0];
  assert.ok(labels, copy);
  return labels;
}

test('the run is asked each member the drawing calls on a kept part, as a field of each part', () => {
  const read = atRest(compiledWith(undefined)).mount.reads.find((one) => one.member === '_tabs');
  assert.deepEqual(read?.fields, [
    [EACH, 'label'],
    [EACH, 'kind'],
    [EACH, 'lit'],
  ]);
});

test('a member every part of every example held alike is held by each kept part of the copy, marked as measured', async () => {
  const compiled = compiledWith(TABS);
  const expected =
    '<div class="wd-strip__labels"><span class="wd-strip__label wd-strip__label--number">One</span><span class="wd-strip__label wd-strip__label--number">Two</span></div>';
  const labels = await labelsOf(compiled);
  assert.ok(sameMarkup(labels, expected), `copy:     ${labels}\nexpected: ${expected}`);
  const view = compiled.files.find((file) => file.path === 'components/Strip.tsx')?.text ?? '';
  assert.match(view, /kind: \(\) => \/\* Measured in the package's own render\. \*\/ "number"/);
  // The parts held `lit` differently: the copy gives no value of it.
  assert.doesNotMatch(view, /lit: \(\) =>/);
});

test('without the package drawing every example, or with a part that lacks the member, the kept part holds nothing of it', async () => {
  const lacking = TABS.map(({ label, kind }, at) => (at === 2 ? { label } : { label, kind }));
  for (const compiled of [compiledWith(undefined), compiledWith(lacking)]) {
    const labels = await labelsOf(compiled);
    assert.doesNotMatch(labels, /wd-strip__label--(?:number|lit)/, labels);
  }
});
