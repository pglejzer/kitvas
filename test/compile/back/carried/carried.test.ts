// A copy that carries its package's class: its view takes what the class's code answers from the
// kept instance and the rest from the skeleton, the kit gets the carried files, and the drawn copy
// shows what the package's own code works out, or what the package's render measured where that
// code cannot work it out. The package is invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled } from '../../../../src/compile/domain/back/describe.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { PAD, RAIL, STEPPER, STEPPER_MODULE, TABS, VIEWS } from '../../helpers/carried-package.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

const IR = irOfPackage(STEPPER);
const COMPILED = describeIr(IR, noValues);

const fileIn = (compiled: Compiled, path: string): string | undefined =>
  compiled.files.find((file) => file.path === path)?.text;

/** The copy of `name` drawn with the example `code`. */
async function copyOf(compiled: Compiled, name: string, code: string): Promise<string> {
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawCopy(compiled, name, { ...first, code });
}

test("the view takes what the class's code answers from the carried class, and the skeleton and the description keep only the rest", () => {
  const view = fileIn(COMPILED, 'components/TinyStepper.tsx') ?? '';
  assert.match(view, /^import \$carried from '\.\/TinyStepper\.carried';$/m);
  assert.match(
    view,
    /^import \{ apart, asParent, carry, useCarried \} from '\.\/carried\/runtime';$/m,
  );
  assert.match(view, /^import \{ useTinyStepper \} from '\.\/TinyStepper\.behaviour';$/m);
  assert.match(view, /^ {2}const \$made = useCarried\(\$carried, /m);
  assert.match(view, /\.\.\.carry\(\$made, /);
  // What the copy draws stands inside its instance: the parts drawn in it find it as their parent.
  assert.match(view, /^ {2}return asParent\(\$made, el\(/m);
  // Given to another copy's class as a prop, the copy stands for its instance drawn on the page.
  assert.match(view, /^TinyStepper\.\$carried = \$carried;$/m);
  const behaviour = fileIn(COMPILED, 'components/TinyStepper.behaviour.ts') ?? '';
  assert.match(behaviour, /^ {4}_far: /m);
  assert.match(behaviour, /^ {4}_pending: /m);
  assert.doesNotMatch(behaviour, /^ {4}_(?:label|count|ticks): /m);
  const described = componentOf(COMPILED, 'TinyStepper');
  assert.deepEqual([...new Set(described.open.map((entry) => entry.name))].sort(), [
    '_far',
    '_pending',
  ]);
  const defined = described.definitions.map((one) => one.name);
  assert.ok(
    defined.every((name) => name === '_far' || name === '_pending'),
    `no brief is handed a carried member's definition: ${defined.join(', ')}`,
  );
});

test('a component whose class answers every open member has no skeleton, and its view reads none', () => {
  assert.equal(fileIn(COMPILED, 'components/TinyBadge.behaviour.ts'), undefined);
  assert.doesNotMatch(fileIn(COMPILED, 'components/TinyBadge.tsx') ?? '', /\.behaviour'/);
  assert.equal(componentOf(COMPILED, 'TinyBadge').state, 'done');
});

test('an element its template names is marked for the carried class, and the view reads it by that name, which is no longer open', () => {
  const compiled = describeIr(irOfPackage(VIEWS), noValues);
  const view = fileIn(compiled, 'components/TinyToolbar.tsx') ?? '';
  assert.match(
    view,
    /^import \{ apart, asParent, carry, drawsAgain, refer, useCarried \} from '\.\/carried\/runtime';$/m,
  );
  assert.match(view, /ref: refer\(\$made, "trigger"\)/);
  assert.match(view, /ref: refer\(\$made, "menu"\)/);
  assert.match(view, /send\(self\.menu, "open"\)/);
  assert.deepEqual(componentOf(compiled, 'TinyToolbar').open, []);
});

test('an element that makes a directive of the package makes its carried class there with the inputs the template binds, and writes none of them as a property', () => {
  const compiled = describeIr(irOfPackage(PAD), noValues);
  const view = fileIn(compiled, 'components/TinyPad.tsx') ?? '';
  assert.match(
    view,
    /^import \{ apart, asParent, carry, directed, named, refer, useCarried \} from '\.\/carried\/runtime';$/m,
  );
  // What is bound is read once the element is drawn; the name the template gives an element reads it.
  assert.match(
    view,
    /ref: directed\(\$carried, \$made, \{ TinyWave: \{ trigger: \(\) => \(named\(\$made, "face", 0\)\), disabled: \(\) => \([^}]+\) \} \}, \{ {2}\}\)/,
  );
  assert.doesNotMatch(view, /\.\.\.props\(|wdWave\w*:/);
  assert.ok(fileIn(compiled, 'components/TinyPad.carried.js'), 'the pad carries its file');
});

test('a copy that makes its class and keeps the parts it is given draws them off the page as its content, and reads each kept part from the instance its class keeps', () => {
  const view = fileIn(describeIr(irOfPackage(TABS), noValues), 'components/TinyTabs.tsx') ?? '';
  assert.match(
    view,
    /^import \{ apart, asParent, carry, keptBy, useCarried \} from '\.\/carried\/runtime';$/m,
  );
  assert.match(
    view,
    /^ {2}const \$kept = keptBy\(\$made, "_tabs", partsIn\(children, TinyTab\)\.map\(/m,
  );
  assert.match(view, /^ {4}apart\(\$made, \[children\]\),$/m);
});

// Failed while a copy started off the page only the content of the parts it keeps: a class whose
// view draws its content only once its query has found a part there found none, so it never drew it.
test('a copy whose view draws its content only in a branch starts that content off the page, and one that draws it only in a template does not', () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration('class TinySlide', 'Component', drawn('wd-slide', '<ng-content></ng-content>')),
    declaration(
      'class TinyDeck',
      'Component',
      [
        ...drawn(
          'wd-deck',
          '@if (_composed()) {<ng-content></ng-content>} @else {<b class="wd-deck-empty">Empty</b>}',
        ),
        'queries: [{ propertyName: "_slides", predicate: TinySlide }]',
      ],
      ['_slides;', '_composed() {', '  return this._slides.length > 0;', '}'],
    ),
    declaration(
      'class TinySheet',
      'Component',
      drawn(
        'wd-sheet',
        '<ng-template #body><ng-content></ng-content></ng-template><i class="wd-sheet-mark">{{ _mark() }}</i>',
      ),
      ['_mark() {', "  return 'sheet';", '}'],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-deck', lines, ['TinySlide', 'TinyDeck', 'TinySheet']));
  const compiled = describeIr(ir, noValues);
  assert.match(
    fileIn(compiled, 'components/TinyDeck.tsx') ?? '',
    /^ {4}apart\(\$made, \[children\]\),$/m,
  );
  assert.doesNotMatch(fileIn(compiled, 'components/TinySheet.tsx') ?? '', /apart\(/);
});

test("the kit gets each carried class with its types, the runtime with its types, and the package's carried code", () => {
  const paths = COMPILED.files.map((file) => file.path).filter((path) => path.includes('carried'));
  assert.deepEqual(paths, [
    'components/TinyBadge.carried.d.ts',
    'components/TinyBadge.carried.js',
    'components/TinyStepper.carried.d.ts',
    'components/TinyStepper.carried.js',
    'components/carried/framework.js',
    'components/carried/root.js',
    'components/carried/runtime.d.ts',
    'components/carried/runtime.js',
    STEPPER_MODULE,
  ]);
});

test("the copy draws what the package's own code works out: a root service, a provider function's value, a start hook and an input", async () => {
  const rest = await copyOf(COMPILED, 'TinyStepper', '<TinyStepper />');
  assert.match(rest, /<span class="wd-stepper-label">Next 5<\/span>/);
  // The state starts at 2 in its source; the start hook adds 3 before the first draw.
  assert.match(rest, /<b class="wd-stepper-count">5<\/b>/);
  assert.match(rest, /<em class="wd-stepper-ticks">6<\/em>/);
  // What reads a package that is not read stays the skeleton's, which holds nothing yet.
  assert.match(rest, /<i class="wd-stepper-far"[^>]*><\/i>/);
  const given = await copyOf(COMPILED, 'TinyStepper', '<TinyStepper step={3} />');
  assert.match(given, /<span class="wd-stepper-label">Next 7<\/span>/);
});

test("what the class's code cannot work out (a token nothing gives) is drawn as the package's render measured it, and as nothing before a run", async () => {
  const measured = describeIr(IR, noValues, (name) =>
    name === 'TinyBadge'
      ? {
          html: `<wd-badge ${SCOPE_MARK}="TinyBadge"><span class="wd-badge-text">From the run</span></wd-badge>\n`,
          values: { _text: 'From the run' },
        }
      : undefined,
  );
  const drawn = await copyOf(measured, 'TinyBadge', '<TinyBadge />');
  assert.match(drawn, /<span class="wd-badge-text">From the run<\/span>/);
  const unmeasured = await copyOf(COMPILED, 'TinyBadge', '<TinyBadge />');
  assert.match(unmeasured, /<span class="wd-badge-text"><\/span>/);
});

// Failed while the class was given only the copy's props: its changes hook never ran, and the cell
// had none of the classes that hook decides.
test("a class whose selector asks for the attribute of an input is given the empty text that attribute gives, as the package's render held it, until the copy is given an input the selector asks for", async () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration(
      'class TinyCell',
      'Component',
      [
        ...drawn('td[wdEnd],td[wdStart]', '<ng-content></ng-content>'),
        'inputs: { wdEnd: "wdEnd", wdStart: "wdStart" }',
        'host: { properties: { "class.wd-cell-end": "_end", "class.wd-cell-start": "_start" } }',
        'usesOnChanges: true',
      ],
      [
        'wdEnd = false;',
        'wdStart = false;',
        '_end = false;',
        '_start = false;',
        'ngOnChanges() {',
        '  this._end = this.wdEnd !== false;',
        '  this._start = this.wdStart !== false;',
        '}',
      ],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-cell', lines, ['TinyCell']));
  const measured = describeIr(ir, noValues, () => ({
    html: `<td wdend="" ${SCOPE_MARK}="TinyCell" class="wd-cell-end">Tiny cell</td>\n`,
    values: { wdEnd: '', wdStart: false, _end: true, _start: false },
  }));
  const rest = await copyOf(measured, 'TinyCell', '<TinyCell />');
  assert.match(rest, /class="wd-cell-end"/, rest);
  const given = await copyOf(measured, 'TinyCell', '<TinyCell wdStart="4px" />');
  assert.match(given, /class="wd-cell-start"/, given);
});

// Failed while the package's render had to hold the empty text in every example: one that sets
// another input the selector asks for holds none, so the class at rest was given nothing.
test('the bare attribute gives its empty text at rest though an example that sets another input the selector asks for holds none', async () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration(
      'class TinyCell',
      'Component',
      [
        ...drawn('td[wdEnd],td[wdStart]', '<ng-content></ng-content>'),
        'inputs: { wdEnd: "wdEnd", wdStart: "wdStart" }',
        `host: { properties: { "class.wd-cell-end": "_end", "class.wd-cell-start": "wdStart === 'on'" } }`,
        'usesOnChanges: true',
      ],
      [
        'wdEnd = false;',
        "wdStart = '';",
        '_end = false;',
        'ngOnChanges() {',
        '  this._end = this.wdEnd !== false;',
        '}',
      ],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-cell', lines, ['TinyCell']));
  const measured = describeIr(ir, noValues, (_name, index) =>
    index === 0
      ? {
          html: `<td wdend="" ${SCOPE_MARK}="TinyCell" class="wd-cell-end">Tiny cell</td>\n`,
          values: { wdEnd: '', wdStart: null, _end: true },
        }
      : {
          html: `<td ${SCOPE_MARK}="TinyCell" class="wd-cell-start">Tiny cell</td>\n`,
          values: { wdEnd: false, wdStart: 'on', _end: false },
        },
  );
  assert.equal(componentOf(measured, 'TinyCell').examples.length, 2);
  const rest = await copyOf(measured, 'TinyCell', '<TinyCell />');
  assert.match(rest, /class="wd-cell-end"/, rest);
  const given = await copyOf(measured, 'TinyCell', '<TinyCell wdStart="on" />');
  assert.match(given, /class="wd-cell-start"/, given);
});

test('a list query holds an empty list from the start: a class that reads it with nothing inside draws a count of none', async () => {
  const drawnRail = await copyOf(
    describeIr(irOfPackage(RAIL), noValues),
    'TinyRail',
    '<TinyRail />',
  );
  assert.match(drawnRail, /<div class="wd-rail-track" data-count="0"><\/div>/);
});

// Failed while the view read such an input from the prop alone: not given, it was nothing, and the
// part it is handed to drew no size.
test('an input whose first value is no literal is read from the class: the part it is handed to draws what the class starts it with, and what the copy is given', async () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration('class TinySizes', 'Component', [
      ...drawn('wd-sizes', '@for (size of sizes; track size) {<i>{{ size }}</i>}'),
      'inputs: { sizes: "sizes" }',
    ]),
    declaration(
      'class TinyPager',
      'Component',
      [
        ...drawn('wd-pager', '<b>{{ _at() }}</b><wd-sizes [sizes]="sizes"></wd-sizes>'),
        'inputs: { sizes: "sizes" }',
      ],
      ['sizes = [10, 20];', '_at() {', '  const at = 1;', '  return at;', '}'],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-pager', lines, ['TinySizes', 'TinyPager']));
  assert.equal(componentIn(ir, 'TinyPager').props[0]?.initial, null);
  const compiled = describeIr(ir, noValues);
  assert.match(await copyOf(compiled, 'TinyPager', '<TinyPager />'), /<i>10<\/i><i>20<\/i>/);
  const given = await copyOf(compiled, 'TinyPager', '<TinyPager sizes={[5]} />');
  assert.match(given, /<wd-sizes[^>]*><i>5<\/i><\/wd-sizes>/);
});

test('what a class emits is taken as a stream: under the interop key a library of streams reads, it gives itself', async () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { output } from '@tiny/core';",
    declaration(
      'class TinyPicker',
      'Component',
      [
        ...drawn('wd-picker', '<span class="wd-picker-stream">{{ _stream() }}</span>'),
        'outputs: { picked: "picked" }',
      ],
      [
        'picked = output();',
        '_stream() {',
        '  const picked = this.picked;',
        "  return picked['@@observable']() === picked ? 'stream' : 'none';",
        '}',
      ],
    ),
  ];
  const compiled = describeIr(irOfPackage(packageOf('wd-picker', lines, ['TinyPicker'])), noValues);
  const copy = await copyOf(compiled, 'TinyPicker', '<TinyPicker />');
  assert.match(copy, /<span class="wd-picker-stream">stream<\/span>/);
});
