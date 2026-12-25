// The Angular front end's reading of an input the class reads through as an object of objects: it
// starts with that object when what it holds otherwise throws on those reads, the empty text the
// framework gives the selector's attribute of its name or nothing at all. And of one a function that
// throws is given: with a value of its own to start with, it is given no other. The packages are
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  declared,
  drawn,
  irOfPackage,
  packageWith,
  typesOf,
} from '../../../helpers/inline-package.ts';

/** A getter as a compiled package writes it, its body `lines`. */
const getter = (name: string, lines: string[]): string =>
  [`get ${name}() {`, ...lines.map((line) => `    ${line}`), '  }'].join('\n');

/** A signal input `name` a parent writes as `source`. */
const signalInput = (name: string, source = name): string =>
  `${name}: { classPropertyName: "${name}", publicName: "${source}", isSignal: true, isRequired: false, transformFunction: null }`;

const EXPORTED = ['TinyFold', 'TinyKept', 'TinyLine', 'TinyPin', 'TinyShown', 'TinyTag'];

const STARTS = packageWith(
  '@tiny/starts',
  'starts',
  [
    "import * as i0 from '@angular/core';",
    // A row whose selector's attribute is its input's name, read two members deep as it draws.
    declaration(
      'class TinyLine',
      'Directive',
      [
        'selector: "[wdLine]"',
        `inputs: { ${signalInput('line', 'wdLine')} }`,
        'host: { properties: { "class": "hostClass" } }',
      ],
      [
        'line = input(void 0, { alias: "wdLine" });',
        getter('hostClass', ['return this.line()?.item["mark"];']),
      ],
    ),
    // One read a member deep as it draws, and deeper only on an event: the empty text holds it.
    declaration(
      'class TinyTag',
      'Directive',
      [
        'selector: "[wdTag]"',
        `inputs: { ${signalInput('tag', 'wdTag')} }`,
        'host: { properties: { "attr.data-size": "size" } }',
      ],
      [
        'tag = input(void 0, { alias: "wdTag" });',
        getter('size', ['return this.tag()?.length;']),
        'toggle() { this.tag().item.open = true; }',
      ],
    ),
    // One that tests the holder of its deep read first.
    declaration(
      'class TinyPin',
      'Directive',
      [
        'selector: "[wdPin]"',
        `inputs: { ${signalInput('pin', 'wdPin')} }`,
        'host: { properties: { "attr.title": "title" } }',
      ],
      [
        'pin = input(void 0, { alias: "wdPin" });',
        getter('title', [
          'if (this.pin()?.item) {',
          '  return this.pin()?.item.name;',
          '}',
          'return null;',
        ]),
      ],
    ),
    // A fold whose template reads a member of its input outright, and never the input alone.
    declaration(
      'class TinyFold',
      'Component',
      [
        ...drawn('wd-fold', '@if (fold().item.open) {<i>open</i>}'),
        `inputs: { ${signalInput('fold')} }`,
      ],
      ['fold = input(...ngDevMode ? [void 0, { debugName: "fold" }] : []);'],
    ),
    // One that tests its input before it reads through it; one that starts with an object.
    declaration(
      'class TinyShown',
      'Component',
      [
        ...drawn('wd-shown', '@if (fold()) {<i>{{ fold().item.open }}</i>}'),
        `inputs: { ${signalInput('fold')} }`,
      ],
      ['fold = input(void 0);'],
    ),
    declaration(
      'class TinyKept',
      'Component',
      [
        ...drawn('wd-kept', '@if (fold().item.open) {<i>open</i>}'),
        `inputs: { ${signalInput('fold')} }`,
      ],
      ['fold = input({ item: { open: true } });'],
    ),
  ],
  EXPORTED,
  typesOf([], []),
);

const IR = irOfPackage(STARTS);

const startsOf = (name: string): Record<string, string> | undefined =>
  componentIn(IR, name).stand.starts;

/** The markup the run stands the example at rest of `name` in. */
const markupOf = (name: string): string =>
  componentOf(describeIr(IR, noValues), name).examples.find(
    (example) => example.title === 'At rest',
  )?.mount.markup ?? '';

test("an input its selector's attribute names, read two members deep as it draws, starts with the object those reads go through", () => {
  // Failed while the attribute gave it the empty text, whose member read nothing and threw.
  assert.deepEqual(startsOf('TinyLine'), { line: '{ item: {} }' });
  assert.match(markupOf('TinyLine'), /\[wdLine\]="\{ item: \{\} \}"/);
  assert.doesNotMatch(markupOf('TinyLine'), / wdLine[ >]/);
  assert.equal(startsOf('TinyTag'), undefined);
  assert.equal(startsOf('TinyPin'), undefined);
});

test('an input that holds nothing and whose template reads a member of it outright starts with that object', () => {
  // Failed while it held nothing and the template threw reading its member.
  assert.deepEqual(startsOf('TinyFold'), { fold: '{ item: {} }' });
  assert.match(markupOf('TinyFold'), /\[fold\]="\{ item: \{\} \}"/);
  assert.equal(startsOf('TinyShown'), undefined);
  assert.equal(startsOf('TinyKept'), undefined);
});

/** A dial whose start hands `paired` and `kind` to a function of its module that may throw. */
const DIAL = irOfPackage(
  packageWith(
    '@tiny/dial',
    'dial',
    [
      "import * as i0 from '@angular/core';",
      'function fits(value, paired, kind) {',
      '  if (Array.isArray(value) !== paired) {',
      "    throw new Error('wd-dial: the value does not fit.');",
      '  }',
      '  return kind;',
      '}',
      declaration(
        'class TinyDial',
        'Component',
        [
          ...drawn('wd-dial', '<i class="wd-dial-knob"></i>'),
          'inputs: { paired: "paired", kind: "kind" }',
        ],
        [
          'paired = false;',
          'kind;',
          'ngOnInit() {',
          '  this._kind = fits(1, this.paired, this.kind);',
          '}',
        ],
      ),
    ],
    ['TinyDial'],
    typesOf(declared('TinyDial', ['paired: boolean;', 'kind: string;'], 'cmp', 'wd-dial'), [
      'TinyDial',
    ]),
  ),
);

test('an input a function that throws is given, which starts with a value of its own, is given no other', () => {
  // Failed while the dial was run as paired, which no code of its page asked for: its example at
  // rest showed another dial than the copy's.
  assert.deepEqual(componentIn(DIAL, 'TinyDial').stand.starts, { kind: "'a'" });
});
