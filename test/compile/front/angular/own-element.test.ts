// A declaration with an empty template is a sheet only when its host holds nothing and it takes no
// input. One that draws its own element (a class, an attribute, a binding on its host, or an input)
// is a component whose root is that element, and its styles go with it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stateOf } from '../../../../src/compile/domain/ir-walk.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';

const PACKAGE = packageOf(
  'wd-rules',
  [
    declaration(
      'class Rule',
      'Component',
      [
        ...drawn('wd-rule', '', '.wd-rule { display: block; border-top: 1px solid gray; }'),
        'inputs: { vertical: "vertical" }',
        'host: { attributes: { role: "separator" }, properties: { "attr.aria-orientation": "vertical ? \\"vertical\\" : \\"horizontal\\"", "class.wd-rule-vertical": "vertical" }, classAttribute: "wd-rule" }',
      ],
      ['vertical = false;'],
    ),
    declaration('class Spacer', 'Component', [
      ...drawn('wd-spacer', '', '.wd-spacer { flex: 1; }'),
      'host: { classAttribute: "wd-spacer" }',
    ]),
    declaration(
      'class Slot',
      'Component',
      [...drawn('wd-slot', '', '.wd-slot { flex: 1; }'), 'inputs: { gap: "gap" }'],
      ['gap = 0;'],
    ),
    declaration(
      'class _RuleLoader',
      'Component',
      drawn('ng-component', '', '.wd-hidden { position: absolute; }'),
    ),
  ],
  ['Rule', 'Spacer', 'Slot'],
);

test('an empty template with a host class, attribute or binding and an input is a component, not a sheet', () => {
  const ir = irOfPackage(PACKAGE);
  assert.deepEqual(
    ir.sheets.map((one) => one.name),
    ['_RuleLoader'],
    'only the loader is a sheet',
  );
  const rule = componentIn(ir, 'Rule');
  assert.notEqual(stateOf(rule), 'not-compiled');
  assert.deepEqual(rule.host.classes, ['wd-rule']);
  assert.equal(rule.host.attributes.role, 'separator');
  assert.ok(rule.host.bound.length > 0, 'its host bindings are read');
  assert.deepEqual(rule.template, [], 'it draws no child');
  assert.ok(rule.styles.join('\n').includes('border-top'), 'its styles go with it');
});

test('an empty template with a host class only, or an input only, is a component too', () => {
  const ir = irOfPackage(PACKAGE);
  assert.deepEqual(componentIn(ir, 'Spacer').host.classes, ['wd-spacer']);
  assert.deepEqual(
    componentIn(ir, 'Slot').props.map((prop) => prop.name),
    ['gap'],
  );
});

test('a style loader with nothing on its host and no input stays a sheet', () => {
  const ir = irOfPackage(PACKAGE);
  assert.deepEqual(ir.sheets, [{ name: '_RuleLoader', css: '.wd-hidden { position: absolute; }' }]);
  assert.equal(
    ir.components.some((one) => one.name === '_RuleLoader'),
    false,
  );
});
