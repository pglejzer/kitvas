// The Angular front end's reading of a template: an input of a directive on an element (rule 3),
// a directive an element matches by a bare attribute, an outlet that draws the parent's content
// (rule 10), an outlet that draws what a member of the class holds, the static host classes and attributes of a directive on an element, and a binding
// written in an attribute's spelling.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { angularPackage } from '../../../../src/compile/domain/front/angular/front.ts';
import type { IrExpr, IrNode } from '../../../../src/compile/domain/ir.ts';
import { childLists } from '../../../../src/compile/domain/ir-walk.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import type { PackageSource } from '../../../../src/compile/ports/source.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';
import { named, opened, parser, tinyIr } from '../../helpers/tiny-ir.ts';

after(stopDrawing);

test("an input of a directive its host reads is the directive's too, and the element holds the host's binding of it with the value the template binds", () => {
  const toggle = named('TinyToggle');
  assert.deepEqual(opened(toggle), []);
  const [track] = toggle.template;
  assert.ok(track?.kind === 'element', 'the track is an element');
  const ripple = track.children.find((child) => child.kind === 'element');
  assert.ok(ripple?.kind === 'element', 'the ripple is an element');
  const checked: IrExpr = { kind: 'read', from: 'prop', name: 'checked' };
  assert.deepEqual(ripple.bound, [
    { target: 'class', name: 'tiny-ripple-centered', value: checked },
  ]);
  assert.deepEqual(ripple.directives, {
    TinyRipple: { trigger: { kind: 'literal', value: null }, centered: checked },
  });
});

/** A directive whose host binds a class to its input and to another member of its own. */
const LAMP = packageOf(
  'wd-lamp',
  [
    declaration(
      'class TinyLit',
      'Directive',
      [
        'selector: "[wd-lit]"',
        'inputs: { lit: ["wdLit", "lit"] }',
        'host: { properties: { "class.wd-lit-on": "lit && _ready" } }',
      ],
      ['lit = false;', '_ready = true;'],
    ),
    declaration(
      'class TinyLamp',
      'Component',
      [
        ...drawn(
          'wd-lamp',
          '<span class="wd-lamp-bulb" wd-lit [wdLit]="on"></span>',
          '.wd-lit-on { color: gold; }',
        ),
        'inputs: { on: "on" }',
      ],
      ['on = false;'],
    ),
  ],
  ['TinyLit', 'TinyLamp'],
);

test('an input of a directive whose host binding of it reads another member of the directive is given to the directive, whose class answers its look', () => {
  const lamp = componentIn(irOfPackage(LAMP), 'TinyLamp');
  // Failed while it was listed as open: the copy makes the directive's class.
  assert.deepEqual(opened(lamp), []);
  const [bulb] = lamp.template;
  assert.ok(bulb?.kind === 'element', 'the bulb is an element');
  assert.deepEqual(bulb.bound, []);
  // Failed while the element made the directive given no input: its class worked on none.
  assert.deepEqual(bulb.directives, {
    TinyLit: { lit: { kind: 'read', from: 'prop', name: 'on' } },
  });
});

/** A directive matched by its own tag or by an attribute, and one that asks an attribute of a plain tag. */
const GLYPH = packageOf(
  'wd-glyph',
  [
    declaration(
      'class WdGlyph',
      'Directive',
      ['selector: "wd-glyph,[wd-glyph]"', 'inputs: { kind: "kind" }'],
      ['kind = "";'],
    ),
    declaration('class WdPlainLink', 'Directive', ['selector: "a:not([wdQuiet])"']),
    declaration(
      'class WdBadge',
      'Component',
      drawn('wd-badge', '<wd-glyph kind="close" /><a wdQuiet>Close</a>'),
    ),
  ],
  ['WdGlyph', 'WdPlainLink', 'WdBadge'],
);

test("an element whose own tag is a directive's selector makes that directive; a plain tag, whose selector may ask for what is not read, makes none", () => {
  // Failed while a directive was matched by attributes only: such an element drew nothing in it.
  const [glyph, link] = componentIn(irOfPackage(GLYPH), 'WdBadge').template;
  assert.ok(glyph?.kind === 'element' && link?.kind === 'element');
  assert.deepEqual(glyph.directives, { WdGlyph: { kind: { kind: 'literal', value: 'close' } } });
  assert.equal(link.directives, undefined);
});

/** A directive with two selectors and no input, on one element of a view by a bare attribute. */
const GLOW = packageOf(
  'wd-glow',
  [
    declaration('class WdGlow', 'Directive', ['selector: "[wdGlow], [wdGlowDeep]"']),
    declaration(
      'class WdCard',
      'Component',
      drawn(
        'wd-card',
        '<div class="wd-card-body" wdGlowDeep tabindex="-1"></div><i class="wd-card-mark"></i>',
      ),
    ),
  ],
  ['WdGlow', 'WdCard'],
);

test('an element whose attribute alone matches a directive makes it, with no input bound; one that matches none makes none', () => {
  const [body, mark] = componentIn(irOfPackage(GLOW), 'WdCard').template;
  assert.ok(body?.kind === 'element' && mark?.kind === 'element');
  assert.deepEqual(body.directives, { WdGlow: {} });
  assert.equal(mark.directives, undefined);
});

/** A directive whose element sets three inputs by plain attributes: one makes a boolean of it. */
const KNOB = packageOf(
  'wd-knob',
  [
    declaration(
      'class WdKnob',
      'Directive',
      [
        'selector: "[wdKnob]"',
        'inputs: { round: ["wdRound", "round", booleanAttribute], flat: ["wdFlat", "flat"], tone: ["wdTone", "tone"] }',
      ],
      ['round = false;', 'flat = false;', "tone = '';"],
    ),
    declaration(
      'class WdDial',
      'Component',
      drawn('wd-dial', '<i class="wd-dial-knob" wdKnob wdRound wdFlat wdTone="warm"></i>'),
    ),
  ],
  ['WdKnob', 'WdDial'],
);

test("a plain attribute named for an input of a directive the element makes gives that input the attribute's text, or true to one that makes a boolean of it, and stays on the element", () => {
  const [knob] = componentIn(irOfPackage(KNOB), 'WdDial').template;
  assert.ok(knob?.kind === 'element');
  // Failed while only a bound input reached a directive, which kept its own default, and while a
  // boolean input was given the text: an empty one reads as false. And while one that only starts
  // as a boolean was given true: the framework gives it the text.
  assert.deepEqual(knob.directives, {
    WdKnob: {
      round: { kind: 'literal', value: true },
      flat: { kind: 'literal', value: '' },
      tone: { kind: 'literal', value: 'warm' },
    },
  });
  assert.equal(knob.attributes.wdRound, '');
});

test("an input of a directive on an element is not written as the element's property: one the directive's class takes is given to it there", () => {
  const view = describeIr(tinyIr, noValues).files.find(
    (file) => file.path === 'components/TinyToggle.tsx',
  );
  assert.match(view?.text ?? '', /tiny-toggle-ripple/);
  assert.match(view?.text ?? '', /tiny-ripple-centered/);
  assert.doesNotMatch(view?.text ?? '', /tinyRippleCentered/);
  // The toggle's class answers nothing: the directive stands in no instance of it.
  assert.match(view?.text ?? '', /^import \{ directed \} from '\.\/carried\/runtime';$/m);
  assert.match(
    view?.text ?? '',
    /ref: directed\(\$carried, null, \{ TinyRipple: \{ trigger: \(\) => \(null\), centered: \(\) => \([^{}]*checked\b[^{}]*\) \} \}, \{ {2}\}\)/,
  );
});

test('a bare outlet that injects ViewContainerRef is the default slot marked as an outlet, ngTemplateOutlet-like ones with an input are not', () => {
  // TinyRow: a directive of the base package, on an ng-container with nothing else on it.
  const row = named('TinyRow');
  assert.deepEqual(row.template, [{ kind: 'slot', name: null, fallback: [] }]);
  assert.deepEqual(row.slots, [{ name: null, select: null, outlet: true }]);
  // A default slot drawn by `<ng-content>` is no outlet.
  assert.deepEqual(named('TinyButton').slots, [{ name: null, select: null }]);
  // TinyPanel: an outlet with its input bound, and one named like an outlet that injects nothing.
  const panel = named('TinyPanel');
  assert.deepEqual(panel.slots, []);
  const [root] = panel.template;
  assert.ok(root?.kind === 'element');
  assert.deepEqual(
    root.children.map((child) => child.kind),
    ['unknown', 'unknown'],
  );
});

test("an example of a component whose default slot is an outlet puts nothing inside its element, as the package draws nothing there without its parent's parts", () => {
  const [atRest] = componentOf(describeIr(tinyIr, noValues), 'TinyRow').examples;
  assert.ok(atRest !== undefined, 'TinyRow has an example');
  assert.match(atRest.code, /^<TinyRow\s*\/>$/);
  assert.match(atRest.mount.markup, /^<tiny-row [^>]*><\/tiny-row>$/);
  assert.match(atRest.original ?? '', /^<tiny-row [^>]*><\/tiny-row>$/);
  assert.equal(atRest.notCompared, null);
});

/** An outlet directive, and two components that bind it to a member: in a template, a container. */
const OUTLETS = packageOf(
  'wd-outlets',
  [
    declaration(
      'class TinyHeaderOutlet',
      'Directive',
      ['selector: "[tinyHeaderOutlet]"', 'inputs: { portal: ["tinyHeaderOutlet", "portal"] }'],
      ['_viewContainer = inject(ViewContainerRef);', 'portal = null;'],
    ),
    declaration(
      'class TinyCalendar',
      'Component',
      drawn(
        'wd-calendar',
        '<div class="wd-calendar"><ng-template [tinyHeaderOutlet]="_headerPortal"></ng-template><span class="wd-calendar-body">Body</span></div>',
        '.wd-calendar { display: grid; }',
      ),
      ['_headerPortal;', '_build() {', '  this._headerPortal = makePortal();', '}'],
    ),
    declaration(
      'class TinyStep',
      'Component',
      drawn(
        'wd-step',
        '<section class="wd-step"><ng-container [tinyHeaderOutlet]="_portal"></ng-container></section>',
        '.wd-step { display: block; }',
      ),
      ['_portal;', '_build() {', '  this._portal = makePortal();', '}'],
    ),
  ],
  ['TinyHeaderOutlet', 'TinyCalendar', 'TinyStep'],
);

/** Every node of a list, at any depth. */
const everyNode = (list: IrNode[]): IrNode[] =>
  list.flatMap((node) => [node, ...childLists(node).flatMap(everyNode)]);

test('an outlet bound to a member is that member, open and look, where the outlet stands', () => {
  const ir = irOfPackage(OUTLETS);
  const bound = [
    ['TinyCalendar', '_headerPortal'],
    ['TinyStep', '_portal'],
  ] as const;
  for (const [name, member] of bound) {
    const component = componentIn(ir, name);
    const unread = everyNode(component.template).filter((node) => node.kind === 'unknown');
    assert.deepEqual(unread, [], `${name} reads its outlet`);
    assert.deepEqual(component.slots, [], `${name} takes no content`);
    assert.deepEqual(
      [...new Set(component.open.map((entry) => entry.name))],
      [member],
      `${name} leaves only ${member} open`,
    );
    assert.ok(
      component.open.every((entry) => entry.look),
      `${name}: what the outlet draws is look`,
    );
  }
});

test("the copy draws the node an outlet's member holds where the outlet stands, and the original is not compared", async () => {
  const compiled = describeIr(irOfPackage(OUTLETS), noValues);
  const text = (path: string): string =>
    compiled.files.find((file) => file.path === path)?.text ?? '';
  const view = text('components/TinyCalendar.tsx');
  assert.match(view, /self\._headerPortal/);
  assert.doesNotMatch(view, /not read/);
  assert.match(text('components/TinyCalendar.behaviour.ts'), /_headerPortal:/);
  const { examples } = componentOf(compiled, 'TinyCalendar');
  assert.ok(examples.length > 0, 'TinyCalendar has examples');
  for (const example of examples) {
    assert.equal(example.original, null, example.title);
    assert.equal(example.notCompared, 'content the class builds', example.title);
  }
  // Once an agent writes the member, the copy draws its node in the outlet's place.
  const behaviour = [
    "import { createElement } from 'react';",
    'export function useTinyCalendar() {',
    "  return { _headerPortal: createElement('b', { className: 'wd-calendar-header' }, 'May') };",
    '}',
    '',
  ].join('\n');
  const written = {
    ...compiled,
    files: compiled.files.map((file) =>
      file.path === 'components/TinyCalendar.behaviour.ts' ? { ...file, text: behaviour } : file,
    ),
  };
  const [atRest] = examples;
  assert.ok(atRest !== undefined);
  const copy = await drawCopy(written, 'TinyCalendar', atRest);
  assert.match(
    copy,
    /<div class="wd-calendar"><b class="wd-calendar-header">May<\/b><span class="wd-calendar-body">Body<\/span><\/div>/,
  );
  // An object the class built that is no node (what the outlet is given to build) draws nothing.
  const built = [
    'export function useTinyCalendar() {',
    "  return { _headerPortal: { component: 'TinyHeader' } };",
    '}',
    '',
  ].join('\n');
  const object = {
    ...compiled,
    files: compiled.files.map((file) =>
      file.path === 'components/TinyCalendar.behaviour.ts' ? { ...file, text: built } : file,
    ),
  };
  assert.match(
    await drawCopy(object, 'TinyCalendar', atRest),
    /<div class="wd-calendar"><span class="wd-calendar-body">Body<\/span><\/div>/,
  );
});

const GRIDS = packageOf(
  'wd-grids',
  [
    declaration(
      'class TinyGrid',
      'Component',
      drawn(
        'wd-grid',
        '@for (row of _rows; track row; let rowIndex = $index) {@for (cell of row; track cell; let colIndex = $index, last = $last) {<span class="wd-grid-cell" [attr.data-row]="rowIndex" [attr.data-col]="colIndex" [class.wd-grid-last]="last">{{ cell }}</span>}}',
      ),
      ['_rows = this.cells();'],
    ),
  ],
  ['TinyGrid'],
);

test('a loop keeps the names its template gives its own values', () => {
  const grid = componentIn(irOfPackage(GRIDS), 'TinyGrid');
  const named = everyNode(grid.template).flatMap((node) =>
    node.kind === 'for' ? [node.named] : [],
  );
  assert.deepEqual(named, [{ rowIndex: '$index' }, { colIndex: '$index', last: '$last' }]);
});

const LETS = packageOf(
  'wd-lets',
  [
    declaration(
      'class TinyField',
      'Component',
      [
        ...drawn(
          'wd-field',
          '@let dim = disabled;@let label = dim ? "Off" : "On";<span class="wd-field-box" [class.wd-field-dim]="dim">@if (dim) {<i class="wd-field-off"></i>}<b class="wd-field-label">{{ label }}</b></span>',
          '.wd-field-dim { opacity: 0.5; }',
        ),
        'inputs: { disabled: "disabled" }',
      ],
      ['disabled = false;'],
    ),
  ],
  ['TinyField'],
);

test('a name a template declares for a value is read as that value wherever it is read later', async () => {
  const ir = irOfPackage(LETS);
  const field = componentIn(ir, 'TinyField');
  const unread = everyNode(field.template).filter((node) => node.kind === 'unknown');
  assert.deepEqual(unread, []);
  assert.deepEqual(opened(field), []);
  const compiled = describeIr(ir, noValues);
  const examples = componentOf(compiled, 'TinyField').examples;
  const [atRest, disabled] = [
    examples.find((each) => each.title === 'At rest'),
    examples.find((each) => each.title === 'disabled'),
  ];
  assert.ok(atRest !== undefined && disabled !== undefined, 'an example at rest and one disabled');
  assert.match(atRest.original ?? '', />On<\/b>/);
  assert.doesNotMatch(atRest.original ?? '', /wd-field-dim|wd-field-off/);
  assert.match(disabled.original ?? '', /wd-field-dim/);
  assert.match(disabled.original ?? '', /<i [^>]*class="wd-field-off"/);
  assert.match(disabled.original ?? '', />Off<\/b>/);
  for (const example of [atRest, disabled]) {
    const copy = await drawCopy(compiled, 'TinyField', example);
    const original = example.original ?? '';
    assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
  }
});

/**
 * A directive with static host classes and a static host attribute, one of its classes bound by
 * its host too; a component whose template puts it on two elements and on a component.
 */
const LABELS = packageOf(
  'wd-labels',
  [
    declaration(
      'class WdLabel',
      'Directive',
      [
        'selector: "[wdLabel]"',
        'host: { attributes: { role: "note" }, properties: { "class.wd-label--on": "on", "class.wd-label--quiet": "false" }, classAttribute: "wd-label wd-label--base wd-label--quiet" }',
      ],
      ['on = false;'],
    ),
    declaration('class WdChip', 'Component', drawn('wd-chip', '<ng-content></ng-content>')),
    declaration(
      'class WdToast',
      'Component',
      drawn(
        'wd-toast',
        '<div class="wd-toast-text wd-label" wdLabel>Saved</div><span wdLabel role="status">Undo</span><wd-chip class="wd-toast-chip" wdLabel>New</wd-chip>',
        '.wd-label { display: block; }',
      ),
    ),
  ],
  ['WdLabel', 'WdChip', 'WdToast'],
);

test("an element takes the static host classes and attributes of each directive it matches, after its own and once each; the host's bindings stay out", () => {
  const [text, undo, chip] = componentIn(irOfPackage(LABELS), 'WdToast').template;
  assert.ok(text?.kind === 'element' && undo?.kind === 'element' && chip?.kind === 'component');
  // `wd-label` is the element's own already; `wd-label--quiet` is the host's binding to decide.
  assert.equal(text.attributes.class, 'wd-toast-text wd-label wd-label--base');
  assert.equal(text.attributes.role, 'note');
  // The element's own attribute stands.
  assert.equal(undo.attributes.class, 'wd-label wd-label--base');
  assert.equal(undo.attributes.role, 'status');
  // A component's node passes them in its class.
  assert.equal(chip.name, 'WdChip');
  assert.equal(chip.attributes.class, 'wd-toast-chip wd-label wd-label--base');
});

/** Bindings written in an attribute's spelling: on the host of a custom element, and on an input. */
const SPELLED = packageOf(
  'wd-spelled',
  [
    declaration(
      'class WdNode',
      'Component',
      [
        ...drawn(
          'wd-node',
          '<input class="wd-node-name" [readonly]="locked" [aria-labelledby]="labelId">',
        ),
        'inputs: { focusIndex: "focusIndex", locked: "locked", labelId: "labelId" }',
        'host: { properties: { "tabindex": "focusIndex" } }',
      ],
      ['focusIndex = 0;', 'locked = false;', 'labelId = "";'],
    ),
  ],
  ['WdNode'],
);

test("a property binding in an attribute's spelling is the DOM property it maps to, on the host and in a template; an aria one is its attribute", () => {
  const node = componentIn(irOfPackage(SPELLED), 'WdNode');
  const prop = (name: string): IrExpr => ({ kind: 'read', from: 'prop', name });
  assert.deepEqual(node.host.bound, [
    { target: 'property', name: 'tabIndex', value: prop('focusIndex') },
  ]);
  const [field] = node.template;
  assert.ok(field?.kind === 'element');
  assert.deepEqual(field.bound, [
    { target: 'property', name: 'readOnly', value: prop('locked') },
    { target: 'attribute', name: 'aria-labelledby', value: prop('labelId') },
  ]);
  // No binding is left open as a property the element lacks.
  assert.deepEqual(opened(node), []);
});

const SPACED = packageOf(
  'wd-spaced',
  [
    declaration(
      'class WdRow',
      'Component',
      [
        ...drawn('wd-row', '<span class="wd-row-cell" [style.--wd-row-gap]="gap"></span>'),
        'inputs: { gap: "gap" }',
        'host: { properties: { "style.--wd-row-speed": "gap" } }',
      ],
      ['gap = "4px";'],
    ),
  ],
  ['WdRow'],
);

test('a binding of a custom style property names it as the page does, on the host and in a template', () => {
  const row = componentIn(irOfPackage(SPACED), 'WdRow');
  const gap: IrExpr = { kind: 'read', from: 'prop', name: 'gap' };
  assert.deepEqual(row.host.bound, [{ target: 'style', name: '--wd-row-speed', value: gap }]);
  const [cell] = row.template;
  assert.ok(cell?.kind === 'element');
  assert.deepEqual(cell.bound, [{ target: 'style', name: '--wd-row-gap', value: gap }]);
});

/** A package whose view binds inputs of directives its base declares. */
const bound = (view: string, fields: string[]): PackageSource =>
  packageOf(
    'wd-uses',
    [declaration('class WdRow', 'Component', [...drawn('wd-row', view), ...fields])],
    ['WdRow'],
  );

const FROM_BASE = packageOf(
  'wd-base',
  [
    declaration(
      'class WdLinkTarget',
      'Directive',
      [
        'selector: "[wdLink]"',
        'inputs: { target: ["wdLink", "target"] }',
        'host: { properties: { "class.wd-linked": "target" } }',
      ],
      ['target = "";'],
    ),
    declaration(
      'class WdActive',
      'Directive',
      [
        'selector: "[wdActive]"',
        'inputs: { state: ["wdActive", "state"], options: ["options", "options"] }',
      ],
      ['state = "";', 'options = [];'],
    ),
  ],
  ['WdLinkTarget', 'WdActive'],
);

const rowIn = (source: PackageSource) =>
  componentIn(angularPackage.ir({ source, bases: [FROM_BASE] }, parser), 'WdRow');

test("an input bound on a directive a base declares is that directive's, given to the instance the element makes, and no property of the element", () => {
  const row = rowIn(bound('<a [wdLink]="dest" class="wd-row"></a>', ['inputs: { dest: "dest" }']));
  assert.deepEqual(opened(row), []);
  const [link] = row.template;
  assert.ok(link?.kind === 'element');
  assert.deepEqual(link.directives, {
    WdLinkTarget: { target: { kind: 'read', from: 'prop', name: 'dest' } },
  });
  assert.deepEqual(
    link.bound.filter((one) => one.target === 'property'),
    [],
  );
});

test('two inputs of one base directive on one element, one of them a literal, are both given and none is open', () => {
  const row = rowIn(
    bound(`<li wdActive [wdActive]="'on'" [options]="opts"></li>`, ['inputs: { opts: "opts" }']),
  );
  assert.deepEqual(opened(row), []);
  const [item] = row.template;
  assert.ok(item?.kind === 'element');
  assert.deepEqual(item.directives, {
    WdActive: {
      state: { kind: 'literal', value: 'on' },
      options: { kind: 'read', from: 'prop', name: 'opts' },
    },
  });
});
