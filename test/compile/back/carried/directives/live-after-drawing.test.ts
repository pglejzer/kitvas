// An effect the framework runs after the drawing (`afterRenderEffect`), in a real page: it hears
// what it reads there, as any effect. Needs Chrome, Edge or Chromium and skips when none starts.
// The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const DOORS = describeIr(
  irOfPackage(
    packageOf(
      'wd-doors',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, afterRenderEffect, inject, input, signal } from '@tiny/core';",
        declaration(
          'class TinySlide',
          'Directive',
          [
            'selector: "[wdSlide]"',
            'inputs: { shown: { classPropertyName: "shown", publicName: "wdSlide", isSignal: true, isRequired: false, transformFunction: null } }',
          ],
          [
            '_node = inject(ElementRef).nativeElement;',
            'shown = input(false, { alias: "wdSlide" });',
            'constructor() {',
            '  afterRenderEffect(() => {',
            "    this._node.style.display = this.shown() ? '' : 'none';",
            '  });',
            '}',
          ],
        ),
        declaration(
          'class TinyDoor',
          'Component',
          drawn(
            'wd-door',
            '<button class="wd-door__knob" (click)="turn()">Turn</button><p class="wd-door__room" [wdSlide]="open()">Room</p>',
          ),
          ['open = signal(true);', 'turn() {', '  this.open.set(!this.open());', '}'],
        ),
      ],
      ['TinySlide', 'TinyDoor'],
    ),
  ),
  noValues,
);

// Failed while such an effect only asked for its work after the drawing and read nothing itself:
// it ran once, and the room stayed on the page.
test('an effect that runs after the drawing runs again once what it read has changed', async (t) => {
  const page = await pressed(t, DOORS, 'TinyDoor', '<TinyDoor />', ['.wd-door__knob']);
  if (page === undefined) return;
  assert.match(page, /<p class="wd-door__room"[^>]* style="display: none;"/, page);
  const twice = ['.wd-door__knob', '.wd-door__knob'];
  const back = (await pressed(t, DOORS, 'TinyDoor', '<TinyDoor />', twice)) ?? '';
  assert.match(back, /<p class="wd-door__room"/, back);
  assert.doesNotMatch(back, /display: none/, back);
});
