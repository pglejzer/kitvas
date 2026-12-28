// Which components of the package a class's code can make itself (`carry/makes.ts`), as the IR says
// it. The packages are invented (`fixtures/made-by-class.ts`, `fixtures/opened-by-class.ts`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MADE_IR } from '../../../fixtures/made-by-class.ts';
import { MENUS_IR } from '../../../fixtures/opened-by-class.ts';
import { componentIn } from '../../../helpers/inline-package.ts';

// Failed while nothing read what a class makes: its copy had no class of the tip to draw.
test('a class makes the components its code names, in its own code and in the services it calls', () => {
  assert.deepEqual(componentIn(MADE_IR, 'TinyTipFor').carried?.makes, ['TinyTip']);
  assert.deepEqual(componentIn(MADE_IR, 'TinyDialog').carried?.makes, ['TinyBox']);
});

test('a class whose hooks make a component is made, and so is the class of the component it makes', () => {
  for (const name of ['TinyTipFor', 'TinyTip', 'TinyDialog', 'TinyBox'])
    assert.equal(componentIn(MADE_IR, name).carried?.made, true, name);
  assert.match(componentIn(MADE_IR, 'TinyDialog').carried?.text ?? '', /, opens: true \};$/m);
});

test('a class that reaches no maker makes none: not for a base whose other member makes one, nor for a part it only queries or injects', () => {
  for (const name of ['TinyMenuTrigger', 'TinyMenu', 'TinyMenuItem', 'TinyBar'])
    assert.equal(componentIn(MENUS_IR, name).carried?.makes, undefined, name);
});
