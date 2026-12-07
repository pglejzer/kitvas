// What the Angular front end draws where a component stands. A template made only of parts its
// class draws elsewhere, with no value given to them, is drawn in place: the variables a part takes
// from its context are no value given. A part beside what the template draws stays a part. A
// content query, its class's or its base's, is empty at rest: an example projects only text, so
// the copy and the original draw the state with nothing projected.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import {
  type Declared,
  readPackage,
} from '../../../../src/compile/domain/front/angular/read-package.ts';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { stateOf } from '../../../../src/compile/domain/ir-walk.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** The template's top level: an element as `tag.class`, any other node as its kind. */
const topLevel = (component: IrComponent): string[] =>
  component.template.map((node) =>
    node.kind === 'element' ? `${node.tag}.${node.attributes.class ?? ''}` : node.kind,
  );

const PANELS = packageOf(
  'wd-panels',
  [
    declaration(
      'class Popover',
      'Component',
      drawn(
        'wd-popover',
        '<ng-template><div class="wd-popover-panel"><ng-content></ng-content></div></ng-template>',
        '.wd-popover-panel { padding: 8px; }',
      ),
    ),
    declaration(
      'class Sheet',
      'Component',
      drawn(
        'wd-sheet',
        '<ng-template #content><section class="wd-sheet-body"><ng-content></ng-content></section></ng-template>',
      ),
    ),
    declaration(
      'class Suggest',
      'Component',
      drawn(
        'wd-suggest',
        '<ng-template let-labelId="id"><div class="wd-suggest-panel" [attr.aria-labelledby]="labelId"></div></ng-template>',
      ),
    ),
    declaration(
      'class Tabs',
      'Component',
      drawn(
        'wd-tabs',
        '<div class="wd-tabs"><ng-content></ng-content></div><ng-template><span class="wd-tabs-body"></span></ng-template>',
      ),
    ),
  ],
  ['Popover', 'Sheet', 'Suggest', 'Tabs'],
);

test('a template made only of parts its class draws elsewhere, given no value, is drawn in place', () => {
  const ir = irOfPackage(PANELS);
  const popover = componentIn(ir, 'Popover');
  assert.deepEqual(topLevel(popover), ['div.wd-popover-panel']);
  assert.ok(
    popover.slots.some((slot) => slot.name === null),
    'its content goes in the panel',
  );
  assert.deepEqual(topLevel(componentIn(ir, 'Sheet')), ['section.wd-sheet-body'], 'named or not');
  const suggest = componentIn(ir, 'Suggest');
  assert.deepEqual(
    topLevel(suggest),
    ['div.wd-suggest-panel'],
    'one that takes its context variables',
  );
  // Those come from the context its class draws it with: drawn in place, nothing gives them.
  assert.doesNotMatch(JSON.stringify(suggest.template), /"from":"local"/);
  const [atRest] = componentOf(describeIr(ir, noValues), 'Popover').examples;
  assert.equal(atRest?.notCompared, null);
  assert.match(atRest?.original ?? '', /<div class="wd-popover-panel">Popover<\/div>/);
});

test('a part beside what the template draws stays a part', () => {
  const ir = irOfPackage(PANELS);
  assert.deepEqual(topLevel(componentIn(ir, 'Tabs')), ['div.wd-tabs', 'fragment']);
});

const TABS = packageOf(
  'wd-tabs',
  [
    declaration(
      'class TabLink',
      'Component',
      [
        ...drawn(
          'wd-tab-link',
          '<span class="wd-tab-link-label"><ng-content></ng-content></span>',
          '.wd-tab-link-label { font-weight: 500; }',
        ),
        'host: { properties: { "class.wd-tab-active": "_active" }, classAttribute: "wd-tab" }',
      ],
      ['_active;', 'select() {', '    this._active = true;', '  }'],
    ),
    declaration(
      'class TabNav',
      'Component',
      drawn(
        'wd-tab-nav',
        '<nav class="wd-tab-nav-bar"><ng-content></ng-content></nav>',
        '.wd-tab { padding: 0 24px; }\n.wd-tab.wd-tab-active { color: #222; }',
      ),
    ),
  ],
  ['TabLink', 'TabNav'],
);

// Rule 11 reads the sheets that style the host where it stands, another component's too.
test('a class styled only in the sheet of another component that styles the host is look, and kept in the original', () => {
  const ir = irOfPackage(TABS);
  const link = componentIn(ir, 'TabLink');
  assert.ok(
    link.open.some((entry) => entry.name === '_active' && entry.readBy === 'class' && entry.look),
    'the class is seen',
  );
  const values = (name: string) =>
    name === 'TabLink' ? JSON.stringify({ 'At rest': { _active: true } }) : undefined;
  const [atRest] = componentOf(describeIr(ir, values), 'TabLink').examples;
  assert.equal(atRest?.notCompared, null);
  assert.match(atRest?.original ?? '', /class="[^"]*\bwd-tab-active\b/);
});

const ITEMS = packageOf(
  'wd-items',
  [
    declaration('class ItemAvatar', 'Directive', ['selector: "[wdItemAvatar]"']),
    declaration(
      'class ItemBase',
      'Directive',
      [
        'queries: [{ propertyName: "_avatars", predicate: ItemAvatar }, { propertyName: "_icon", first: true, predicate: ItemAvatar, descendants: true }]',
      ],
      ['_avatars;', '_icon;'],
    ),
    declaration('class Item extends ItemBase', 'Component', [
      ...drawn(
        'wd-item',
        '<span class="wd-item-text"><ng-content></ng-content></span>@if (_icon) {<span class="wd-item-icon"></span>}',
        '.wd-item { display: flex; }\n.wd-item-with-avatar { padding-left: 56px; }\n.wd-item-icon { width: 24px; }',
      ),
      'usesInheritance: true',
      'host: { properties: { "class.wd-item-with-avatar": "_avatars.length !== 0", "attr.tabindex": "_avatars.length ? 0 : -1" }, classAttribute: "wd-item" }',
    ]),
    declaration(
      'class ChipSet',
      'Component',
      [
        ...drawn(
          'wd-chip-set',
          '<div class="wd-chip-set-row"><ng-content></ng-content></div>',
          '.wd-chip-set-empty { min-height: 0; }',
        ),
        'queries: [{ propertyName: "_chips", predicate: ItemAvatar, descendants: true, isSignal: true }]',
        'host: { properties: { "attr.tabindex": "_chips().length === 0 ? -1 : 0", "class.wd-chip-set-empty": "_chips().length === 0" }, classAttribute: "wd-chip-set" }',
      ],
      ['_chips = contentChildren(ItemAvatar, { descendants: true });'],
    ),
  ],
  ['Item', 'ChipSet', 'ItemAvatar'],
);

function declared(className: string): Declared {
  const found = readPackage(ITEMS, []).declared.find((one) => one.className === className);
  assert.ok(found, `${className} is declared`);
  return found;
}

test("a content query is a state, empty at rest: a list, a first match, a signal, a base's", () => {
  const item = declared('Item');
  assert.equal(item.states._avatars, '[]');
  assert.equal(item.states._icon, 'null');
  assert.equal(declared('ChipSet').states._chips, '[]');
});

test('a component whose open reads are content queries is no look', () => {
  const ir = irOfPackage(ITEMS);
  for (const name of ['Item', 'ChipSet']) {
    const component = componentIn(ir, name);
    assert.equal(stateOf(component), 'behaviour', name);
    assert.ok(component.open.length > 0, `${name} leaves how its queries change open`);
    assert.ok(
      component.open.every((entry) => !entry.look),
      `${name}: ${component.open.map((entry) => entry.name).join(', ')}`,
    );
  }
});

test('an empty content query is drawn alike in the copy and the original', async () => {
  const compiled = describeIr(irOfPackage(ITEMS), noValues);
  const rest: Record<string, { has: RegExp[]; lacks: RegExp[] }> = {
    Item: { has: [/tabindex="-1"/], lacks: [/wd-item-with-avatar/, /wd-item-icon/] },
    ChipSet: { has: [/tabindex="-1"/, /\bwd-chip-set-empty\b/], lacks: [] },
  };
  for (const [name, { has, lacks }] of Object.entries(rest)) {
    const { examples } = componentOf(compiled, name);
    assert.ok(examples.length > 0, `${name} has examples`);
    for (const example of examples) {
      assert.equal(example.notCompared, null, `${name}, "${example.title}"`);
      const original = example.original ?? '';
      const copy = await drawCopy(compiled, name, example);
      assert.ok(sameMarkup(copy, original), `${name}:\ncopy:     ${copy}\noriginal: ${original}`);
    }
    const original = examples[0]?.original ?? '';
    for (const pattern of has) assert.match(original, pattern);
    for (const pattern of lacks) assert.doesNotMatch(original, pattern);
  }
});
