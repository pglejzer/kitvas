// A class whose hook of its first inputs asks for a check of its view, which the framework draws there
// and then, finds the parts the view draws once it has asked: here it tells each to count what it was
// given, and a part draws its things only once it has counted them. Drawn and pressed in a real page.
// The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { type Press, pressed } from '../../../helpers/pressed.ts';

/** Two racks of a shelf, and the button that moves what is on in the first to the second. */
const COMPILED = describeIr(
  irOfPackage(
    packageOf(
      'wd-shelf',
      [
        "import * as i0 from '@tiny/core';",
        "import { ChangeDetectorRef, inject } from '@tiny/core';",
        declaration(
          'class TinyRack',
          'Component',
          [
            ...drawn(
              'wd-rack',
              '@if (stat.shown > 0) {<ul>@for (thing of things; track thing.name) {<li class="wd-thing" (click)="_pick(thing)">{{ thing.name }}</li>}</ul>} @else {<p>none</p>}',
            ),
            'inputs: { things: "things" }',
          ],
          [
            '_redraw = inject(ChangeDetectorRef);',
            'things = [];',
            'stat = { shown: 0 };',
            '_pick(thing) {',
            '  thing.on = !thing.on;',
            '}',
            'count() {',
            '  this.stat.shown = this.things.length;',
            '  this._redraw.markForCheck();',
            '}',
          ],
        ),
        declaration(
          'class TinyShelf',
          'Component',
          [
            ...drawn(
              'wd-shelf',
              '<wd-rack class="wd-near" [things]="near"></wd-rack><button class="wd-move" (click)="_move()"></button><wd-rack class="wd-far" [things]="far"></wd-rack>',
            ),
            'inputs: { things: "things" }',
            'viewQueries: [{ propertyName: "racks", predicate: TinyRack, descendants: true }]',
          ],
          [
            '_redraw = inject(ChangeDetectorRef);',
            'racks;',
            'things = [];',
            'near = [];',
            'far = [];',
            'ngOnChanges(changes) {',
            '  if (changes.things) {',
            '    this.near = this.things.filter((one) => !one.far);',
            '    this.far = this.things.filter((one) => one.far);',
            '    this._redraw.detectChanges();',
            '    this._tell();',
            '  }',
            '}',
            '_tell() {',
            '  if (!this.racks) return;',
            '  this.racks.forEach((one) => one.count());',
            '}',
            '_move() {',
            '  for (const one of this.near.filter((each) => each.on)) {',
            '    this.near.splice(this.near.indexOf(one), 1);',
            '    this.far.splice(0, 0, one);',
            '  }',
            '  this._tell();',
            '}',
          ],
        ),
      ],
      ['TinyRack', 'TinyShelf'],
    ),
  ),
  noValues,
);

const SHELF =
  '<TinyShelf things={[{ name: "oak" }, { name: "elm" }, { name: "ash", far: true }]} />';

/** The names each rack draws after `presses`, the near one's then the far one's; undefined with no browser. */
async function racks(
  t: Parameters<typeof pressed>[0],
  presses: Press[],
): Promise<string[][] | undefined> {
  const html = await pressed(t, COMPILED, 'TinyShelf', SHELF, presses);
  return html
    ?.split('wd-move')
    .map((side) => [...side.matchAll(/<li[^>]*>([^<]*)</g)].map(([, name = '']) => name));
}

test('the parts a class tells of its first inputs, after a check of its view, draw what they count', async (t) => {
  const shown = await racks(t, []);
  if (shown === undefined) return;
  // Failed before: the hook ran before any part stood, so none was told and each drew `none`.
  assert.deepEqual(shown, [['oak', 'elm'], ['ash']]);
});

test('what is picked in one part moves to the other by the button', async (t) => {
  const shown = await racks(t, ['.wd-near .wd-thing', '.wd-move']);
  if (shown === undefined) return;
  // Failed before: neither part drew a thing to press.
  assert.deepEqual(shown, [['elm'], ['oak', 'ash']]);
});
