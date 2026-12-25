// What a directive's inputs are given, in a real page: an object the template writes is the same one
// while its parts hold the same values, a template of the view is the same one always, and a host
// directive is given what its host hands on. Needs Chrome, Edge or Chromium; skips when none starts. The packages, the classes and their names are
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Compiled } from '../../../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const HEAD = "import * as i0 from '@tiny/core';";

const TRACK = packageOf(
  'wd-track',
  [
    HEAD,
    "import { ChangeDetectorRef, ElementRef, inject } from '@tiny/core';",
    // Told anew it asks for a drawing, as one that places what it opens does; it stops at nine.
    declaration(
      'class TinyNote',
      'Directive',
      ['selector: "[wdNote]"', 'inputs: { given: ["wdNote", "given"] }', 'usesOnChanges: true'],
      [
        'given;',
        'told = 0;',
        '_element = inject(ElementRef);',
        '_redraw = inject(ChangeDetectorRef);',
        'ngOnChanges() {',
        '  this.told += 1;',
        "  this._element.nativeElement.setAttribute('data-told', this.told + ' ' + this.given.side);",
        '  if (this.told < 9) this._redraw.markForCheck();',
        '}',
      ],
    ),
    declaration(
      'class TinyTrack',
      'Component',
      drawn(
        'wd-track',
        '<button (click)="turn()">Turn</button><i [wdNote]="{ side: side(), gaps: [2, 4] }"></i>',
      ),
      [
        "_side = 'start';",
        'side() {',
        '  return this._side;',
        '}',
        'turn() {',
        "  this._side = 'end';",
        '}',
      ],
    ),
  ],
  ['TinyNote', 'TinyTrack'],
);

test('a directive bound to an object the template writes is told once, and once more when a part of it changes', async (t) => {
  const track = describeIr(irOfPackage(TRACK), noValues);
  const rest = await pressed(t, track, 'TinyTrack', '<TinyTrack />', []);
  if (rest === undefined) return;
  // Failed while each drawing's object was another one to the directive: told anew, it asked for a
  // drawing, which told it again, without end.
  assert.match(rest, /data-told="1 start"/, rest);
  const turned = (await pressed(t, track, 'TinyTrack', '<TinyTrack />', ['button'])) ?? '';
  assert.match(turned, /data-told="2 end"/, turned);
});

const LABEL = packageOf(
  'wd-label',
  [
    HEAD,
    "import { ChangeDetectorRef, ElementRef, ViewContainerRef, inject } from '@tiny/core';",
    // It draws the template it is given inside its element; told anew, it asks for a drawing, until nine.
    declaration(
      'class TinyShow',
      'Directive',
      ['selector: "[wdShow]"', 'inputs: { given: ["wdShow", "given"] }', 'usesOnChanges: true'],
      [
        'given;',
        'told = 0;',
        '_element = inject(ElementRef);',
        '_place = inject(ViewContainerRef);',
        '_redraw = inject(ChangeDetectorRef);',
        'ngOnChanges() {',
        '  this.told += 1;',
        "  this._element.nativeElement.setAttribute('data-told', String(this.told));",
        '  if (this.told < 9) this._redraw.markForCheck();',
        '}',
        'ngAfterViewInit() {',
        '  const view = this._place.createEmbeddedView(this.given);',
        '  view.rootNodes.forEach((node) => this._element.nativeElement.appendChild(node));',
        '}',
      ],
    ),
    declaration(
      'class TinyLabel',
      'Component',
      drawn(
        'wd-label',
        '<button (click)="turn()">Turn</button><i [wdShow]="words"></i><ng-template #words><b>{{ side() }}</b></ng-template>',
      ),
      [
        "_side = 'start';",
        'side() {',
        '  return this._side;',
        '}',
        'turn() {',
        "  this._side = 'end';",
        '}',
      ],
    ),
  ],
  ['TinyShow', 'TinyLabel'],
);

test('a directive bound to a template of the view is told of it once, and draws what the view now draws for it', async (t) => {
  const label = describeIr(irOfPackage(LABEL), noValues);
  const rest = await pressed(t, label, 'TinyLabel', '<TinyLabel />', []);
  if (rest === undefined) return;
  // Failed while each drawing's template was another one to the directive: told anew, it asked for a
  // drawing, which told it again, without end.
  assert.match(rest, /<i[^>]* data-told="1"[^>]*>[\s\S]*<b>start<\/b>/, rest);
  const turned = (await pressed(t, label, 'TinyLabel', '<TinyLabel />', ['button'])) ?? '';
  assert.match(turned, /<i[^>]* data-told="1"[^>]*>[\s\S]*<b>end<\/b>/, turned);
});

const FOLD = packageOf(
  'wd-fold',
  [
    HEAD,
    "import { ElementRef, effect, inject, input } from '@tiny/core';",
    declaration(
      'class TinyFold',
      'Directive',
      [
        'selector: "[wd-fold]"',
        'inputs: { open: { classPropertyName: "open", publicName: "open", isSignal: true, isRequired: false, transformFunction: null } }',
      ],
      [
        'open = input(false);',
        '_element = inject(ElementRef);',
        'constructor() {',
        '  effect(() => {',
        "    this._element.nativeElement.style.height = this.open() ? 'auto' : '0px';",
        '  });',
        '}',
      ],
    ),
    declaration(
      'class TinyShelf',
      'Component',
      [
        ...drawn('wd-shelf', '<b [attr.data-at]="_at()"></b><ng-content></ng-content>'),
        'inputs: { shown: "shown" }',
        'hostDirectives: [{ directive: TinyFold, inputs: ["open", "shown"] }]',
      ],
      ['shown = false;', '_at() {', '  const at = 1;', '  return at;', '}'],
    ),
  ],
  ['TinyFold', 'TinyShelf'],
);

/** A person's page: a button shows the shelf, and hides it. */
const PAGE = `import { useState } from 'react';
import { TinyShelf } from './TinyShelf';

export function ShelfPage() {
  const [shown, setShown] = useState(false);
  return (
    <>
      <button onClick={() => setShown(!shown)}>Show</button>
      <TinyShelf shown={shown}>Books</TinyShelf>
    </>
  );
}
`;

test("a host directive is given its host's input by the name the host hands it on by, at each change", async (t) => {
  const compiled = describeIr(irOfPackage(FOLD), noValues);
  const shelf: Compiled = {
    ...compiled,
    files: [...compiled.files, { path: 'components/ShelfPage.tsx', text: PAGE }],
  };
  const page = (presses: string[]) => pressed(t, shelf, 'ShelfPage', '<ShelfPage />', presses);
  const shut = await page([]);
  if (shut === undefined) return;
  assert.match(shut, /<wd-shelf[^>]* style="height: 0px;?"/, shut);
  const open = (await page(['button'])) ?? '';
  // Failed while a host directive was given nothing: it held its element shut for good.
  assert.match(open, /<wd-shelf[^>]* style="height: auto;?"/, open);
  const again = (await page(['button', 'button'])) ?? '';
  assert.match(again, /<wd-shelf[^>]* style="height: 0px;?"/, again);
});
