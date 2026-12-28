// A directive whose class queries the content of its element for another directive, both made on
// elements of one view, in a real page: it finds the one inside, and drops it once that has left.
// Needs Chrome, Edge or Chromium and skips when none starts. The package, the classes and their
// names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const PLATE = describeIr(
  irOfPackage(
    packageOf(
      'wd-plate',
      [
        "import * as i0 from '@tiny/core';",
        "import { computed, contentChild, signal } from '@tiny/core';",
        declaration('class TinyGlyph', 'Directive', ['selector: "[wdGlyph]"'], ['size = 1;']),
        declaration(
          'class TinyPlate',
          'Directive',
          [
            'selector: "[wdPlate]"',
            'host: { properties: { "class": "look()" } }',
            'queries: [{ propertyName: "glyph", first: true, predicate: TinyGlyph, isSignal: true }]',
          ],
          [
            'glyph = contentChild(TinyGlyph, { descendants: false });',
            "look = computed(() => (this.glyph() ? 'wd-plate--glyph' : 'wd-plate--plain'));",
          ],
        ),
        declaration(
          'class TinyTray',
          'Component',
          drawn(
            'wd-tray',
            '<button class="wd-tray__turn" (click)="turn()">Turn</button><p class="near" wdPlate>@if (full()) {<i wdGlyph>Glyph</i>}</p><p class="deep" wdPlate><b><i wdGlyph>Deep</i></b></p>',
          ),
          ['full = signal(true);', 'turn() {', '  this.full.set(!this.full());', '}'],
        ),
      ],
      ['TinyGlyph', 'TinyPlate', 'TinyTray'],
    ),
  ),
  noValues,
);

// Failed while only a component's content was looked through: the plate of a button with an icon
// alone took the look of one with a label.
test('a directive finds the directive its content query asks for on an element inside its own, and drops it once it left', async (t) => {
  const tray = await pressed(t, PLATE, 'TinyTray', '<TinyTray />', []);
  if (tray === undefined) return;
  assert.match(tray, /<p class="near wd-plate--glyph"/, tray);
  // A query without descendants takes the children of its element alone.
  assert.match(tray, /<p class="deep wd-plate--plain"/, tray);
  const turned = (await pressed(t, PLATE, 'TinyTray', '<TinyTray />', ['.wd-tray__turn'])) ?? '';
  assert.match(turned, /<p class="near wd-plate--plain"/, turned);
  const twice = ['.wd-tray__turn', '.wd-tray__turn'];
  const back = (await pressed(t, PLATE, 'TinyTray', '<TinyTray />', twice)) ?? '';
  assert.match(back, /<p class="near wd-plate--glyph"/, back);
});
