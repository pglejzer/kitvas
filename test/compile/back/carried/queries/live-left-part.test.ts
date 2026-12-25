// A query of a class for one part of its view, once that part has left: it holds nothing, before the
// class's own check of its view runs, and takes the next part drawn there, which has started by then.
// Needs Chrome, Edge or Chromium and skips when none starts. The package, the classes and their names
// are invented.

import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { type Press, pressed } from '../../../helpers/pressed.ts';

const query = (propertyName: string, predicate: string): string =>
  `{ propertyName: "${propertyName}", first: true, predicate: ${predicate}, descendants: true }`;
const leaf = (name: string, tag: string): string =>
  declaration(
    `class ${name}`,
    'Component',
    [
      ...drawn(tag, '<p #text><ng-content></ng-content></p>'),
      `viewQueries: [${query('text', '["text"]')}]`,
    ],
    [`name = '${tag}';`, 'text;', 'said() {', '  return this.text.nativeElement.textContent;', '}'],
  );

/** A book that shows a cover or its pages, and notes after each turn which of the two it holds. */
const compiled = describeIr(
  irOfPackage(
    packageOf(
      'wd-book',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, inject } from '@tiny/core';",
        leaf('TinyCover', 'wd-cover'),
        leaf('TinyPages', 'wd-pages'),
        declaration(
          'class TinyBook',
          'Component',
          [
            ...drawn(
              'wd-book',
              '<button (click)="turn()"></button>@if (open) {<wd-pages>Pages</wd-pages>} @else {<wd-cover>Cover</wd-cover>}',
            ),
            `viewQueries: [${query('cover', 'TinyCover')}, ${query('pages', 'TinyPages')}]`,
          ],
          [
            'open = false;',
            'cover;',
            'pages;',
            '_turned = false;',
            '_host = inject(ElementRef);',
            'turn() {',
            '  this.open = !this.open;',
            '  this._turned = true;',
            '}',
            'ngAfterViewChecked() {',
            '  if (!this._turned) return;',
            '  this._turned = false;',
            "  const held = [this.cover, this.pages].filter(Boolean).map((one) => one.name).join('+');",
            "  this._host.nativeElement.setAttribute('data-held', held);",
            "  this._host.nativeElement.setAttribute('data-said', (this.pages ?? this.cover).said());",
            '}',
          ],
        ),
      ],
      ['TinyCover', 'TinyPages', 'TinyBook'],
    ),
  ),
  noValues,
);

const book = (t: TestContext, presses: Press[]) =>
  pressed(t, compiled, 'TinyBook', '<TinyBook />', presses);

test('when the check of a view runs, a query holds no part that has left, and the part drawn in its place has started', async (t) => {
  const open = await book(t, ['button']);
  if (open === undefined) return;
  // Failed while a part that left stayed in its query: both were held.
  assert.match(open, /data-held="wd-pages"/, open);
  const shut = (await book(t, ['button', 'button'])) ?? '';
  assert.match(shut, /data-held="wd-cover"/, shut);
  // Failed while the check ran before the part just drawn had drawn its own view: it said nothing.
  assert.match(open, /data-said="Pages"/, open);
  assert.match(shut, /data-said="Cover"/, shut);
});
