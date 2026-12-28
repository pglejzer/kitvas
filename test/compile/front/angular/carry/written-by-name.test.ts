// A field code writes by its name, given in quotes (`panel.set('wide', value)`, `['icon', () => …]`
// written on the panel by a computed key): it is filled by code, as one written plainly is.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

const PANEL = irOfPackage(
  packageOf(
    'wd-tip',
    [
      "import * as i0 from '@tiny/core';",
      declaration(
        'class TinyPanel',
        'Component',
        drawn(
          'wd-panel',
          '<span class="wd-panel" [class.wd-panel--wide]="wide" [class.wd-panel--flat]="flat" [attr.data-icon]="icon" [attr.data-note]="note">Tip</span>',
        ),
        [
          'wide = false;',
          'flat = false;',
          'icon;',
          'note;',
          'set(key, value) {',
          '  this[key] = value;',
          '}',
        ],
      ),
      declaration(
        'class TinyOpener',
        'Directive',
        ['selector: "[wdOpener]"'],
        [
          'panel;',
          'names() {',
          "  return { icon: ['icon', () => this.icon] };",
          '}',
          'open(value) {',
          "  this.panel.set('wide', value);",
          "  this.element.classList.toggle(value, 'flat');",
          '}',
        ],
      ),
    ],
    ['TinyPanel', 'TinyOpener'],
  ),
);

// Failed while only `panel.wide = …` counted: the class was written into the copy as never there,
// and the field with no first value was left to the copy, which draws nothing for it.
test('a field code writes by its name in quotes, a value after it, is filled by code: it is read from its class', () => {
  const panel = componentIn(PANEL, 'TinyPanel');
  assert.deepEqual([...(panel.carried?.members ?? [])].sort(), ['icon', 'wide']);
});

test('a field no code writes, or whose name is a last value in quotes, is what it starts with', () => {
  const panel = componentIn(PANEL, 'TinyPanel');
  const open = panel.open.map((entry) => entry.name);
  assert.ok(!open.includes('flat'));
  assert.ok(!(panel.carried?.members ?? []).includes('note'));
});
