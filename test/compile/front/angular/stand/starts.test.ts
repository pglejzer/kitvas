// The Angular front end's reading of an input the class reads through as an object of objects: it
// starts with that object when what it holds otherwise throws on those reads, the empty text the
// framework gives the selector's attribute of its name or nothing at all, whether its view, its
// start or a part its view hands it to reads it so. And of one a function that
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

/**
 * A cell that hands its node on whole beside a read of its mark; months whose start works out their
 * rows from the words they are given, and read what is picked only on a press; the panel that hands
 * its words to the months; and a sheet that hands them on too, and draws without them.
 */
const PANEL = irOfPackage(
  packageWith(
    '@tiny/panel',
    'panel',
    [
      "import * as i0 from '@angular/core';",
      declaration(
        'class TinyCell',
        'Component',
        [
          ...drawn(
            'wd-cell',
            '<ng-container [ngTemplateOutlet]="icon" [ngTemplateOutletContext]="{ $implicit: node, mark: node.mark }"></ng-container>',
          ),
          'inputs: { node: "node", icon: "icon" }',
        ],
        ['node;', 'icon;'],
      ),
      declaration(
        'class TinyMonths',
        'Component',
        [
          ...drawn('wd-months', '@for (row of rows; track row) {<i>{{ row.text }}</i>}'),
          'inputs: { words: "words", picked: "picked" }',
        ],
        [
          'words;',
          'picked;',
          'rows = [];',
          'ngOnInit() {',
          '  this.render();',
          '}',
          'render() {',
          '  this.rows = this.makeRows();',
          '}',
          'makeRows() {',
          '  const row = {',
          "    text: this.words.month || 'MMM',",
          '    press: () => {',
          '      this.picked.at = row;',
          '    }',
          '  };',
          '  return [row];',
          '}',
        ],
      ),
      declaration(
        'class TinyPanel',
        'Component',
        [
          ...drawn('wd-panel', '<div><wd-months [words]="words!"></wd-months></div>'),
          'inputs: { words: "words" }',
        ],
        ['words;'],
      ),
      declaration(
        'class TinySheet',
        'Component',
        [
          ...drawn('wd-sheet', '@if (words) {<wd-months [words]="words"></wd-months>}'),
          'inputs: { words: "words" }',
        ],
        ['words;'],
      ),
    ],
    ['TinyCell', 'TinyMonths', 'TinyPanel', 'TinySheet'],
    typesOf([], []),
  ),
);

const panelStarts = (name: string): Record<string, string> | undefined =>
  componentIn(PANEL, name).stand.starts;

test('an input handed on whole beside a read of its member starts with an object', () => {
  // Failed while handing it on counted as a test of it: the package threw reading its member.
  assert.deepEqual(panelStarts('TinyCell'), { node: '{}' });
});

test('an input the class reads a member of as it starts, or a part its view hands it to does, starts with an object; one read on an event, or tested first, does not', () => {
  // Failed while only the view's reads counted: the months, and the panel that draws them, threw.
  assert.deepEqual(panelStarts('TinyMonths'), { words: '{}' });
  assert.deepEqual(panelStarts('TinyPanel'), { words: '{}' });
  assert.equal(panelStarts('TinySheet'), undefined);
});

/**
 * A node whose classes hold its input's name as a word of a longer one; a feed whose button options
 * only its hook of changes fills, in a method it calls, and its view hands to the button, which
 * reads them outright; one that fills them as it starts too, and one whose view tests them first.
 */
const FEED = irOfPackage(
  packageWith(
    '@tiny/feed',
    'feed',
    [
      "import * as i0 from '@angular/core';",
      declaration(
        'class TinyNode',
        'Component',
        [
          ...drawn(
            'wd-node',
            '<i class="wd-node wd-node-box" [attr.data-end]="\'url(#node-end)\'">{{ node.label }}</i>',
          ),
          'inputs: { node: "node" }',
        ],
        ['node;'],
      ),
      declaration(
        'class TinyPress',
        'Component',
        [
          ...drawn('[wdPress]', '<ng-content></ng-content>'),
          'inputs: { options: "options" }',
          'host: { properties: { "class.wd-off": "options.off" } }',
        ],
        ['options;'],
      ),
      ...[
        { name: 'TinyFeed', tag: 'wd-feed', starts: '', view: '<b wdPress [options]="made"></b>' },
        {
          name: 'TinyReady',
          tag: 'wd-ready',
          starts: 'this.make();',
          view: '<b wdPress [options]="made"></b>',
        },
        {
          name: 'TinyTested',
          tag: 'wd-tested',
          starts: '',
          view: '@if (made) {<b>{{ made.off }}</b>}',
        },
      ].map(({ name, tag, starts, view }) =>
        declaration(
          `class ${name}`,
          'Component',
          [...drawn(tag, view), 'inputs: { note: "note", mode: "mode", off: "off" }'],
          [
            'note;',
            'mode = "select";',
            'off = false;',
            'made;',
            'make() {',
            '  this.made = { off: this.off };',
            '}',
            'ngOnInit() {',
            `  ${starts}`,
            '}',
            'ngOnChanges() {',
            '  this.make();',
            '}',
          ],
        ),
      ),
    ],
    ['TinyFeed', 'TinyNode', 'TinyPress', 'TinyReady', 'TinyTested'],
    typesOf([], []),
  ),
);

const feedStarts = (name: string): Record<string, string> | undefined =>
  componentIn(FEED, name).stand.starts;

test("a word of a longer name that holds the input's name is no read of it", () => {
  // Failed while the class `wd-node-box` counted as a test of `node`: the package threw reading its
  // label.
  assert.deepEqual(feedStarts('TinyNode'), { node: '{}' });
});

test('a class that draws through a field only its hook of changes fills is given the first input that starts with a literal, as that literal', () => {
  // Failed while the example bound no input: the hook never ran, and the button threw reading its
  // options.
  assert.deepEqual(feedStarts('TinyFeed'), { mode: "'select'" });
  // One that fills it as it starts, or tests it first, draws with nothing bound.
  assert.equal(feedStarts('TinyReady'), undefined);
  assert.equal(feedStarts('TinyTested'), undefined);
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
