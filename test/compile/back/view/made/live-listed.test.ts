// A template a directive makes a view of for each item of a list, in the copy, in a real page: the
// directive finds the copy its template stands inside, draws each item, and follows the list as items
// leave, move and come. And a panel a directive opens from code keeps what the directive holds of
// it, whatever the panel's parts read as it is drawn. Needs Chrome, Edge or Chromium and skips when
// none starts. The packages are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

/** A method of a class whose local keeps the member open: the view reads it from the class. */
const AT = ['_at() {', '  const at = 1;', '  return at;', '}'];

const HEAD = [
  "import * as i0 from '@tiny/core';",
  "import { ElementRef, InjectionToken, IterableDiffers, TemplateRef, ViewContainerRef, inject } from '@tiny/core';",
];

const SHELVES = describeIr(
  irOfPackage(
    packageOf(
      'wd-shelves',
      [
        ...HEAD,
        "const TINY_WINDOW = new InjectionToken('window');",
        'function put(place, template, item, at) {\n  place.createEmbeddedView(template, { $implicit: item }, at);\n}',
        declaration(
          'class TinyWindow',
          'Component',
          [
            ...drawn(
              'wd-window',
              '<div class="wd-window__in" #inner [attr.data-at]="_at()"><ng-content></ng-content></div>',
            ),
            'providers: [{ provide: TINY_WINDOW, useExisting: TinyWindow }]',
            'viewQueries: [{ propertyName: "_inner", first: true, predicate: ["inner"], descendants: true, static: true }]',
          ],
          [
            '_inner;',
            'attach(each) {',
            "  this._inner.nativeElement.setAttribute('data-each', each.kind);",
            '}',
            ...AT,
          ],
        ),
        declaration(
          'class TinyEach',
          'Directive',
          ['selector: "[wdEach]"', 'inputs: { items: ["wdEachOf", "items"] }'],
          [
            '_template = inject(TemplateRef);',
            '_place = inject(ViewContainerRef);',
            '_window = inject(TINY_WINDOW, { skipSelf: true });',
            '_differ = inject(IterableDiffers).find([]).create((_at, item) => item);',
            "kind = 'each';",
            'items = [];',
            'constructor() {',
            '  this._window.attach(this);',
            '}',
            'ngDoCheck() {',
            '  const changes = this._differ.diff(this.items);',
            '  if (!changes) return;',
            '  changes.forEachOperation((record, from, to) => {',
            '    if (record.previousIndex === null) put(this._place, this._template, record.item, to);',
            '    else if (to === null) this._place.remove(from);',
            '    else this._place.move(this._place.get(from), to);',
            '  });',
            '}',
          ],
        ),
        declaration(
          'class TinyShelf',
          'Component',
          drawn(
            'wd-shelf',
            [
              '<button class="wd-shelf__turn" (click)="turn()">Turn</button>',
              '<wd-window><ng-template wdEach [wdEachOf]="_items" let-one>',
              '<b class="wd-shelf__one">{{ one }}</b></ng-template></wd-window>',
            ].join(''),
          ),
          [
            "_items = ['One', 'Two', 'Three'];",
            'turn() {',
            "  this._items = ['Three', 'Four', 'One'];",
            '}',
          ],
        ),
        declaration(
          'class TinyTally',
          'Component',
          [
            ...drawn('wd-tally', '<i class="wd-tally__in" [attr.data-at]="_at()"></i>'),
            'inputs: { items: "items" }',
          ],
          [
            '_host = inject(ElementRef).nativeElement;',
            '_differ = inject(IterableDiffers).find([]).create();',
            'items = [];',
            'ngDoCheck() {',
            "  this._host.setAttribute('data-told', String(this._differ.diff(this.items)));",
            '}',
            ...AT,
          ],
        ),
      ],
      ['TinyWindow', 'TinyEach', 'TinyShelf', 'TinyTally'],
    ),
  ),
  noValues,
);

/** The items the shelf shows, in the page's order. */
const itemsOf = (html: string): string[] =>
  [...html.matchAll(/<b class="wd-shelf__one">(\w+)<\/b>/g)].map(([, item = '']) => item);

test('a directive that makes a view of its template for each item finds the copy the template stands inside, and draws every item there', async (t) => {
  const shelf = await pressed(t, SHELVES, 'TinyShelf', '<TinyShelf />', []);
  if (shelf === undefined) return;
  // Failed while the directive was made inside the view's copy only: it found no window round it.
  assert.match(shelf, /<div class="wd-window__in"[^>]* data-each="each"/, shelf);
  // Failed while the differ of every class told no change: the directive made no view.
  assert.deepEqual(itemsOf(shelf), ['One', 'Two', 'Three'], shelf);
});

test('the views follow the list: what left goes, what moved moves, what came stands at its place', async (t) => {
  const shelf = await pressed(t, SHELVES, 'TinyShelf', '<TinyShelf />', ['.wd-shelf__turn']);
  if (shelf === undefined) return;
  // Failed while a place could not find or move a view, and put each new one last.
  assert.deepEqual(itemsOf(shelf), ['Three', 'Four', 'One'], shelf);
});

test('a class that stands on no template is told of no change: its copy draws the list itself', async (t) => {
  const tally = await pressed(t, SHELVES, 'TinyTally', '<TinyTally items={["One"]} />', []);
  if (tally === undefined) return;
  // Would fail with a differ that tells every class: its code would draw the parts a second time.
  assert.match(tally, /<wd-tally[^>]* data-told="null"/, tally);
});

/** A rail that repeats an outlet given each of its items, all but those before `from`. */
const RAIL = describeIr(
  irOfPackage(
    packageOf(
      'wd-rail',
      [
        ...HEAD,
        declaration(
          'class TinyRows',
          'Directive',
          [
            'selector: "[wdRows][wdRowsOf]"',
            'inputs: { items: ["wdRowsOf", "items"], from: ["wdRowsFrom", "from"] }',
            'usesOnChanges: true',
          ],
          [
            '_template = inject(TemplateRef);',
            '_place = inject(ViewContainerRef);',
            'items = [];',
            'from = 0;',
            'ngOnChanges() {',
            '  this._place.clear();',
            '  this.items.forEach((item, index) => {',
            '    if (index >= this.from) this._place.createEmbeddedView(this._template, { $implicit: item, index });',
            '  });',
            '}',
          ],
        ),
        declaration(
          'class TinyRowOutlet',
          'Directive',
          ['selector: "[wdRowOutlet]"', 'inputs: { data: "data" }'],
          ['_place = inject(ViewContainerRef);', 'data = null;'],
        ),
        declaration(
          'class TinyRail',
          'Component',
          [
            ...drawn(
              'wd-rail',
              '<div class="wd-rail__in" [attr.data-at]="_at()"><ng-container *wdRows="let item of items; from: from"><ng-template wdRowOutlet [data]="item"></ng-template></ng-container></div>',
            ),
            'inputs: { items: "items", from: "from" }',
          ],
          ['items = [];', 'from = 0;', ...AT],
        ),
      ],
      ['TinyRows', 'TinyRowOutlet', 'TinyRail'],
    ),
  ),
  noValues,
);

test('an outlet a directive repeats for each item draws the part of the content at the place of its item', async (t) => {
  const parts = '<b>One</b><b>Two</b><b>Three</b>';
  const whole = await pressed(
    t,
    RAIL,
    'TinyRail',
    `<TinyRail items={[1, 2, 3]}>${parts}</TinyRail>`,
    [],
  );
  if (whole === undefined) return;
  assert.match(whole, /data-at="1"><b>One<\/b><b>Two<\/b><b>Three<\/b><\/div>/, whole);
  const later = `<TinyRail items={[1, 2, 3]} from={2}>${parts}</TinyRail>`;
  const windowed = await pressed(t, RAIL, 'TinyRail', later, []);
  // Failed while the outlet stood in place of the directive: the whole content showed, whatever the
  // list held.
  assert.match(windowed ?? '', /data-at="1"><b>Three<\/b><\/div>/, windowed ?? '');
});

const NOTES = describeIr(
  irOfPackage(
    packageOf(
      'wd-notes',
      [
        ...HEAD,
        "const TINY_NONE = new InjectionToken('none');",
        [
          'function show(pane, place, template) {',
          '  const view = place.createEmbeddedView(template);',
          '  view.rootNodes.forEach((node) => pane.appendChild(node));',
          '  view.detectChanges();',
          '}',
        ].join('\n'),
        // Its field is lost, and it is read at each check, in no step of its own.
        declaration(
          'class TinyLost',
          'Component',
          drawn('wd-lost', '<i class="wd-lost__in" [attr.data-at]="_at()"></i>'),
          [
            '_none = inject(TINY_NONE);',
            'ngDoCheck() {',
            '  if (this._none) this.gone = true;',
            '}',
            ...AT,
          ],
        ),
        declaration(
          'class TinyPop',
          'Directive',
          [
            'selector: "[wdPop]"',
            'inputs: { open: ["wdPopOpen", "open"], width: ["wdPopWidth", "width"] }',
            'usesOnChanges: true',
          ],
          [
            '_template = inject(TemplateRef);',
            '_place = inject(ViewContainerRef);',
            '_pane = null;',
            'open = false;',
            "width = '';",
            'ngOnChanges(changes) {',
            '  if (changes.open && this.open) this._attach();',
            '  if (changes.width && this._pane) this._pane.style.width = this.width;',
            '}',
            '_attach() {',
            "  this._pane = document.createElement('div');",
            "  this._pane.className = 'wd-pane';",
            "  document.querySelector('wd-note').parentElement.append(this._pane);",
            '  show(this._pane, this._place, this._template);',
            '}',
          ],
        ),
        declaration(
          'class TinyNote',
          'Component',
          drawn(
            'wd-note',
            '<button class="wd-note__turn" (click)="turn()">Turn</button><ng-template wdPop [wdPopOpen]="_open" [wdPopWidth]="_width"><wd-lost></wd-lost></ng-template>',
          ),
          [
            '_open = false;',
            "_width = '';",
            'turn() {',
            "  if (this._open) this._width = '90px';",
            '  this._open = true;',
            '}',
          ],
        ),
      ],
      ['TinyLost', 'TinyPop', 'TinyNote'],
    ),
  ),
  noValues,
);

test('a pane opened from code takes the width given later, though a part drawn as it opened read what the kit lost', async (t) => {
  const turn = '.wd-note__turn';
  const note = await pressed(t, NOTES, 'TinyNote', '<TinyNote />', [turn, turn]);
  if (note === undefined) return;
  // Failed while what a drawing read counted as read by the step that asked for it: the directive
  // lost the pane it had just made, and never set its width.
  assert.match(note, /<div class="wd-pane" style="width: 90px;"><!----><wd-lost/, note);
});
