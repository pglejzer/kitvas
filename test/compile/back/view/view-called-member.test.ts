// A member the view calls somewhere is a function in the copy's behaviour. Where another binding
// reads the same member with no call, the view reads its value: a bare function handed to a native
// field's boolean property is React's "Invalid value for prop".

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  attribute,
  call,
  component,
  element,
  irOf,
  member,
  noValues,
  open,
  property,
} from '../../fixtures/ir.ts';

const BOX = component('Box', {
  host: { bound: [attribute('data-on', call(open('_on')))] },
  template: [
    element('input', 'wd-box', [], {
      attributes: { type: 'radio' },
      bound: [property('checked', open('_on')), attribute('aria-checked', open('_on'))],
    }),
  ],
  open: [
    member('_on', 'attribute', true, { where: 'host', source: '_on()' }),
    member('_on', 'property', true, { where: 'input', source: '_on()' }),
    member('_on', 'attribute', true, { where: 'input', source: '_on()' }),
  ],
});

// Failed while a member called in one binding and read bare in another was read as the function
// itself: `checked: self._on` handed a function to the field.
test('a member the view calls is called wherever it is read', () => {
  const view = describeIr(irOf([BOX]), noValues).files.find(
    (file) => file.path === 'components/Box.tsx',
  )?.text;
  assert.ok(view !== undefined, 'the copy has a view');
  assert.match(view, /checked: self\._on\(\)/);
  assert.match(view, /"aria-checked": self\._on\(\)/);
  assert.doesNotMatch(view, /self\._on[^(\w]/);
});
