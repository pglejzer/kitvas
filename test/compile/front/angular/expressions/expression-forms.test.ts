// The expression forms the front end reads: a keyed read whose key is an expression, a call of a
// pure member of `Math` over inputs, a handler of two statements, a two-way binding, `undefined`
// and an object literal, with nothing in it, with entries or spreading others first, the template's
// cast `$any(…)` and `typeof`. Each is a form of the IR and leaves nothing open; a
// `Math` member that changes (`random`) stays open, and a call of `Math` on known numbers still
// folds to its value. The packages and the classes are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { IrBinding, IrExpr } from '../../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../../helpers/parity.ts';
import { opened } from '../../../helpers/tiny-ir.ts';

after(stopDrawing);

const FORMS = packageOf(
  'wd-forms',
  [
    declaration(
      'class TinyForm',
      'Component',
      [
        ...drawn(
          'wd-form',
          '<span class="wd-form" [attr.title]="items[key]" [attr.data-pages]="_pages()" [attr.data-fixed]="_fixed()" [attr.data-noise]="_noise()" (click)="_toggle($event); $event.preventDefault()"></span>',
          '.wd-form { display: block; }',
        ),
        'inputs: { items: "items", key: "key", total: "total", size: "size" }',
      ],
      [
        'items = null;',
        'key = "a";',
        'total = 7;',
        'size = 2;',
        '_pages() {',
        '  return Math.ceil(this.total / this.size);',
        '}',
        '_fixed() {',
        '  return Math.ceil(7 / 2);',
        '}',
        '_noise() {',
        '  return Math.random() * this.size;',
        '}',
        '_toggle(event) {',
        '  event.stopPropagation();',
        '}',
      ],
    ),
  ],
  ['TinyForm'],
);

const prop = (name: string): IrExpr => ({ kind: 'read', from: 'prop', name });

/** The binding of the form's element that sets the attribute `name`. */
function bindingOf(name: string): IrBinding {
  const [span] = componentIn(irOfPackage(FORMS), 'TinyForm').template;
  assert.ok(span?.kind === 'element', 'the form draws an element');
  const found = span.bound.find((one) => one.target === 'attribute' && one.name === name);
  assert.ok(found, `${name} is bound`);
  return found;
}

test('a keyed read whose key is an input is an index of its two sides', () => {
  assert.deepEqual(bindingOf('title').value, {
    kind: 'index',
    object: prop('items'),
    key: prop('key'),
  });
});

test('a call of a pure Math member over inputs is a math call, and over known numbers its value', () => {
  assert.deepEqual(bindingOf('data-pages').value, {
    kind: 'math',
    member: 'ceil',
    args: [{ kind: 'binary', op: '/', left: prop('total'), right: prop('size') }],
  });
  assert.deepEqual(bindingOf('data-fixed').value, { kind: 'literal', value: 4 });
});

test('a handler of two statements is a sequence of them, and only what changes stays open', () => {
  const form = componentIn(irOfPackage(FORMS), 'TinyForm');
  const [span] = form.template;
  assert.ok(span?.kind === 'element', 'the form draws an element');
  assert.deepEqual(span.listeners[0]?.handler, {
    kind: 'sequence',
    steps: [
      {
        kind: 'call',
        callee: { kind: 'read', from: 'open', name: '_toggle' },
        args: [{ kind: 'read', from: 'local', name: '$event' }],
      },
      {
        kind: 'call',
        callee: {
          kind: 'member',
          object: { kind: 'read', from: 'local', name: '$event' },
          name: 'preventDefault',
        },
        args: [],
      },
    ],
  });
  // `Math.random()` gives another value on each call: `_noise` is open; the rest read as forms.
  assert.deepEqual(
    opened(form)
      .map(({ name }) => name)
      .sort(),
    ['_noise', '_toggle'],
  );
});

/**
 * A day that takes its value and says when it changes; a month that binds it both ways and is
 * labelled by an input or by nothing; a tab whose options are an optional inject or `{}`.
 */
const HALVES = packageOf(
  'wd-halves',
  [
    declaration(
      'class TinyDay',
      'Component',
      [
        ...drawn('wd-day', '<b class="wd-day">{{ day }}</b>'),
        'inputs: { day: "day" }',
        'outputs: { dayChange: "dayChange" }',
      ],
      ['day = 1;'],
    ),
    declaration(
      'class TinyMonth',
      'Component',
      [
        ...drawn(
          'wd-month',
          '<wd-day class="wd-month-day" [(day)]="day"></wd-day><span class="wd-month-label" [attr.aria-labelledby]="labelId ?? undefined"></span>',
        ),
        'inputs: { day: "day", labelId: "labelId" }',
      ],
      ['day = 1;', 'labelId = null;'],
    ),
    'const TINY_OPTIONS = new InjectionToken("TINY_OPTIONS");',
    declaration(
      'class TinyTab',
      'Component',
      drawn(
        'wd-tab',
        '<span class="wd-tab" [class.wd-tab--set]="config" [class.wd-tab--flat]="flat"></span>',
        '.wd-tab--set { display: block; } .wd-tab--flat { display: flex; }',
      ),
      [
        'config;',
        'get flat() {',
        '  return !!this.config.flat;',
        '}',
        'constructor() {',
        '  const options = inject(TINY_OPTIONS, { optional: true });',
        '  this.config = options || {};',
        '}',
      ],
    ),
  ],
  ['TinyDay', 'TinyMonth', 'TinyTab'],
);

const EVENT: IrExpr = { kind: 'read', from: 'local', name: '$event' };

test('a two-way binding is an input of its value and a listener of its change that writes the value', () => {
  const month = componentIn(irOfPackage(HALVES), 'TinyMonth');
  const [day] = month.template;
  assert.ok(day?.kind === 'component' && day.name === 'TinyDay', 'the month draws a day');
  assert.deepEqual(day.bound, [{ target: 'property', name: 'day', value: prop('day') }]);
  assert.deepEqual(day.listeners, [
    {
      event: 'dayChange',
      handler: { kind: 'binary', op: '=', left: prop('day'), right: EVENT, member: 'day' },
    },
  ]);
  assert.deepEqual(opened(month), []);
});

/**
 * A desk whose `at` is a getter and a setter over a field: it binds it both ways to its knob and
 * sets it in a handler; another handler sets a name of the template's own.
 */
const DESK = packageOf(
  'wd-desk',
  [
    declaration(
      'class TinyKnob',
      'Component',
      [
        ...drawn('wd-knob', '<b class="wd-knob">{{ at }}</b>'),
        'inputs: { at: "at" }',
        'outputs: { atChange: "atChange" }',
      ],
      ['at = 1;'],
    ),
    declaration(
      'class TinyDesk',
      'Component',
      drawn(
        'wd-desk',
        '<wd-knob [(at)]="at"></wd-knob><button class="wd-desk-set" (click)="at = 2"></button><i class="wd-desk-spot" (click)="$event = 3"></i>',
      ),
      [
        '_held = 1;',
        'get at() {',
        '  return this._held;',
        '}',
        'set at(value) {',
        '  this._held = value;',
        '}',
      ],
    ),
  ],
  ['TinyKnob', 'TinyDesk'],
);

test('a write names the member of the class it sets as the template names it, not what its getter returns; a write to a local names none', () => {
  const [knob, button, spot] = componentIn(irOfPackage(DESK), 'TinyDesk').template;
  assert.ok(knob?.kind === 'component' && knob.name === 'TinyKnob', 'the desk draws a knob');
  // The target reads as the input beside it does, through the getter; the member is the name.
  const [given] = knob.bound;
  assert.ok(given, 'the knob is given the value');
  assert.deepEqual(knob.listeners, [
    {
      event: 'atChange',
      handler: { kind: 'binary', op: '=', left: given.value, right: EVENT, member: 'at' },
    },
  ]);
  assert.ok(button?.kind === 'element', 'the desk draws a button');
  assert.deepEqual(button.listeners[0]?.handler, {
    kind: 'binary',
    op: '=',
    left: given.value,
    right: { kind: 'literal', value: 2 },
    member: 'at',
  });
  assert.ok(spot?.kind === 'element', 'the desk draws a spot');
  assert.deepEqual(spot.listeners[0]?.handler, {
    kind: 'binary',
    op: '=',
    left: EVENT,
    right: { kind: 'literal', value: 3 },
  });
});

test('`undefined` is read as `null`: a binding of either sets nothing', () => {
  const [, label] = componentIn(irOfPackage(HALVES), 'TinyMonth').template;
  assert.ok(label?.kind === 'element', 'the month draws its label');
  assert.deepEqual(label.bound, [
    {
      target: 'attribute',
      name: 'aria-labelledby',
      value: {
        kind: 'binary',
        op: '??',
        left: prop('labelId'),
        right: { kind: 'literal', value: null },
      },
    },
  ]);
});

test('`{}` is an object: a test of it holds, a member of it is missing, and the copy draws it as the package does', async () => {
  const ir = irOfPackage(HALVES);
  const tab = componentIn(ir, 'TinyTab');
  assert.deepEqual(opened(tab), []);
  const [span] = tab.template;
  assert.ok(span?.kind === 'element', 'the tab draws an element');
  // `options || {}` with nothing injected is `{}`; `!!{}.flat` is `false`.
  assert.deepEqual(span.bound, [
    { target: 'class', name: 'wd-tab--set', value: { kind: 'object' } },
    { target: 'class', name: 'wd-tab--flat', value: { kind: 'literal', value: false } },
  ]);
  const compiled = describeIr(ir, noValues);
  const atRest = componentOf(compiled, 'TinyTab').examples.find((each) => each.title === 'At rest');
  assert.ok(atRest !== undefined, 'an example at rest');
  const original = atRest.original ?? '';
  assert.match(original, /class="wd-tab wd-tab--set"/);
  const copy = await drawCopy(compiled, 'TinyTab', atRest);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});

/** A substitution of a template literal, built in parts so this file's strings hold none. */
const HINT = ['$', '{hint}'].join('');

/** A plate whose texts hold inputs nobody may give, and which casts a value for the type check. */
const PLATE = packageOf(
  'wd-plate',
  [
    declaration(
      'class TinyPlate',
      'Component',
      [
        ...drawn(
          'wd-plate',
          `<i class="wd-plate wd-plate-{{ kind }}" title="{{ hint }}" [attr.data-word]="\`is-${HINT}\`" [attr.data-owner]="$any(owner).name" (click)="take($any($event))"></i>`,
        ),
        'inputs: { kind: "kind", hint: "hint", owner: "owner" }',
      ],
      ['kind;', 'hint;', 'owner;', 'take(event) {', '  event.preventDefault();', '}'],
    ),
  ],
  ['TinyPlate'],
);

// Failed while a missing value was joined as the script writes it: the copy drew
// `class="wd-plate wd-plate-undefined"` and `title="undefined"`.
test('a value missing between `{{` and `}}` is no text, as the framework writes it, and in a template literal its name', async () => {
  const ir = irOfPackage(PLATE);
  const [plate] = componentIn(ir, 'TinyPlate').template;
  assert.ok(plate?.kind === 'element', 'the plate draws an element');
  assert.deepEqual(plate.bound.find((one) => one.name === 'title')?.value, {
    kind: 'binary',
    op: '??',
    left: prop('hint'),
    right: { kind: 'literal', value: '' },
  });
  const compiled = describeIr(ir, noValues);
  const [first] = componentOf(compiled, 'TinyPlate').examples;
  assert.ok(first !== undefined, 'an example');
  const bare = await drawCopy(compiled, 'TinyPlate', { ...first, code: '<TinyPlate />' });
  assert.match(bare, /class="wd-plate wd-plate-"/, bare);
  assert.match(bare, /title=""/, bare);
  assert.match(bare, /data-word="is-undefined"/, bare);
  const code = '<TinyPlate kind="round" hint="Tea" />';
  const given = await drawCopy(compiled, 'TinyPlate', { ...first, code });
  assert.match(given, /class="wd-plate wd-plate-round"/, given);
  assert.match(given, /title="Tea"/, given);
});

// Failed while the cast was read as a method of the class: `$any` stayed open, and what it was
// given was lost.
test('`$any(x)` in a template is `x`: a cast the framework runs nothing for', () => {
  const plate = componentIn(irOfPackage(PLATE), 'TinyPlate');
  const [element] = plate.template;
  assert.ok(element?.kind === 'element', 'the plate draws an element');
  assert.deepEqual(element.bound.find((one) => one.name === 'data-owner')?.value, {
    kind: 'member',
    object: prop('owner'),
    name: 'name',
  });
  assert.deepEqual(element.listeners[0]?.handler, {
    kind: 'call',
    callee: { kind: 'read', from: 'open', name: 'take' },
    args: [EVENT],
  });
  assert.deepEqual(
    opened(plate).map(({ name }) => name),
    ['take'],
  );
});

/**
 * A sail whose word is an optional inject, null standing alone, which its class fills as it starts
 * or never.
 */
const sail = (starts: string[]) =>
  packageOf(
    'wd-sail',
    [
      "import * as i0 from '@tiny/core';",
      "import { InjectionToken, inject } from '@tiny/core';",
      'const TINY_WORD = new InjectionToken("TINY_WORD");',
      declaration(
        'class TinySail',
        'Component',
        drawn('wd-sail', '<i title="{{ word }}" [attr.data-at]="_at()"></i>'),
        [
          'word = inject(TINY_WORD, { optional: true });',
          ...starts,
          '_at() {',
          '  const at = 1;',
          '  return at;',
          '}',
        ],
      ),
    ],
    ['TinySail'],
  );

test('a member that is null standing alone is still read from the class between `{{` and `}}`, and is no text while it is null', async () => {
  const drawnBy = async (starts: string[]): Promise<string> => {
    const compiled = describeIr(irOfPackage(sail(starts)), noValues);
    const [first] = componentOf(compiled, 'TinySail').examples;
    assert.ok(first !== undefined, 'an example');
    return drawCopy(compiled, 'TinySail', { ...first, code: '<TinySail />' });
  };
  // Failed before: the title was bound to the null itself, which a page writes as the text "null".
  assert.match(await drawnBy([]), /title=""/);
  assert.match(await drawnBy(['ngOnInit() {', "  this['word'] = 'Tea';", '}']), /title="Tea"/);
});

/** A dial that hands a method of its class an object written in place. */
const DIAL = packageOf(
  'wd-dial',
  [
    declaration(
      'class TinyDial',
      'Component',
      [
        ...drawn(
          'wd-dial',
          '<span class="wd-dial" [attr.data-at]="place(\'knob\', { index: 1, edge: size })"></span>',
        ),
        'inputs: { size: "size" }',
      ],
      ['size = 2;', 'place(key, at) {', '  return key + at.index + at.edge;', '}'],
    ),
  ],
  ['TinyDial'],
);

// Failed while an object written with entries was read as an unknown part: the call was given
// nothing in its place, so the copy asked its class (or what the run measured) for another call.
test('an object written with entries is an object of its entries, each read as any expression', () => {
  const dial = componentIn(irOfPackage(DIAL), 'TinyDial');
  const [span] = dial.template;
  assert.ok(span?.kind === 'element', 'the dial draws an element');
  const call = span.bound.find((one) => one.name === 'data-at')?.value;
  assert.ok(call?.kind === 'call', 'the attribute is a call');
  assert.deepEqual(call.args, [
    { kind: 'literal', value: 'knob' },
    {
      kind: 'object',
      entries: {
        index: { kind: 'literal', value: 1 },
        edge: prop('size'),
      },
    },
  ]);
});

/** A key that casts its cap in the template, and draws it as a text only when it is one. */
const KEY = packageOf(
  'wd-key',
  [
    declaration(
      'class TinyKey',
      'Component',
      [
        ...drawn(
          'wd-key',
          '<span class="wd-key" [attr.data-cap]="$any(cap)">@if (typeof cap === \'string\') {<b class="wd-key-cap">{{ cap }}</b>}</span>',
        ),
        'inputs: { cap: "cap" }',
      ],
      ['cap = null;'],
    ),
  ],
  ['TinyKey'],
);

// Failed while the cast was read as a member the class lacks, and `typeof` as an unknown part: the
// copy bound nothing and drew no cap.
test("the template's cast is its value, `typeof` is read, and the copy draws by both", async () => {
  const ir = irOfPackage(KEY);
  const key = componentIn(ir, 'TinyKey');
  assert.deepEqual(opened(key), []);
  const [span] = key.template;
  assert.ok(span?.kind === 'element', 'the key draws an element');
  assert.deepEqual(span.bound.find((one) => one.name === 'data-cap')?.value, prop('cap'));
  const compiled = describeIr(ir, noValues);
  const [first] = componentOf(compiled, 'TinyKey').examples;
  assert.ok(first !== undefined, 'an example');
  const capped = await drawCopy(compiled, 'TinyKey', { ...first, code: '<TinyKey cap="A" />' });
  assert.match(capped, /<span [^>]*data-cap="A"[^>]*><b class="wd-key-cap">A<\/b><\/span>/, capped);
  const bare = await drawCopy(compiled, 'TinyKey', { ...first, code: '<TinyKey cap={1} />' });
  assert.doesNotMatch(bare, /<b /, bare);
});

/** A frame whose style is objects spread into one, and a cell that spreads one after a key. */
const FRAME = packageOf(
  'wd-frame',
  [
    declaration(
      'class TinyFrame',
      'Component',
      [
        ...drawn(
          'wd-frame',
          '<div class="wd-frame" [style]="{ ...{ order: 2 }, ...look, color: \'red\' }"></div>',
        ),
        'inputs: { look: "look" }',
      ],
      ['look = null;'],
    ),
    declaration(
      'class TinyCell',
      'Component',
      [
        ...drawn('wd-cell', '<div class="wd-cell" [style]="{ order: 1, ...look }"></div>'),
        'inputs: { look: "look" }',
      ],
      ['look = null;'],
    ),
  ],
  ['TinyFrame', 'TinyCell'],
);

// Failed while an object that spreads another was not read: the whole style bound as one was
// nothing, so the copy drew none of the style the package's element holds.
test('an object that spreads others is their entries and its own keys in the order written, a later one overwriting an earlier, and the copy draws them', async () => {
  const ir = irOfPackage(FRAME);
  const [frame] = componentIn(ir, 'TinyFrame').template;
  assert.ok(frame?.kind === 'element', 'the frame draws an element');
  assert.deepEqual(frame.bound.find((one) => one.target === 'style')?.value, {
    kind: 'object',
    spreads: [{ kind: 'object', entries: { order: { kind: 'literal', value: 2 } } }, prop('look')],
    entries: { color: { kind: 'literal', value: 'red' } },
  });
  // A key before a spread is an object spread first: the spread after it may overwrite it.
  const [cell] = componentIn(ir, 'TinyCell').template;
  assert.ok(cell?.kind === 'element', 'the cell draws an element');
  assert.deepEqual(cell.bound.find((one) => one.target === 'style')?.value, {
    kind: 'object',
    spreads: [{ kind: 'object', entries: { order: { kind: 'literal', value: 1 } } }, prop('look')],
  });
  const compiled = describeIr(ir, noValues);
  const [first] = componentOf(compiled, 'TinyFrame').examples;
  assert.ok(first !== undefined, 'an example');
  const copy = await drawCopy(compiled, 'TinyFrame', { ...first, code: '<TinyFrame />' });
  assert.match(copy, /<div[^>]*\sstyle="order:2;color:red"/, copy);
  const [given] = componentOf(compiled, 'TinyCell').examples;
  assert.ok(given !== undefined, 'an example');
  const cellCopy = await drawCopy(compiled, 'TinyCell', { ...given, code: '<TinyCell />' });
  assert.match(cellCopy, /<div[^>]*\sstyle="order:1"/, cellCopy);
});
