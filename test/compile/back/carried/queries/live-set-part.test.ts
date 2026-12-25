// A query of a class for one part of its view, given to a setter of that class: the part has
// started by then, so what the setter reads of it is there, as the framework fills a view's queries.
// Needs Chrome, Edge or Chromium and skips when none starts. The package, the classes and their
// names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const query = (propertyName: string, predicate: string, more = ''): string =>
  `{ propertyName: "${propertyName}", first: true, predicate: ${predicate}, descendants: true${more} }`;

/** A search row that hears the field of its own part, which that part finds in its own view. */
const row = (name: string, tag: string, predicate: string): string =>
  declaration(
    `class ${name}`,
    'Component',
    [
      ...drawn(tag, '<wd-field wdMark #part></wd-field>'),
      `viewQueries: [${query('field', predicate)}]`,
    ],
    [
      '_host = inject(ElementRef);',
      "_heard = 'nothing';",
      'set field(part) {',
      '  if (part?.box) this._heard = part.box.nativeElement.tagName;',
      '}',
      'ngAfterViewInit() {',
      "  this._host.nativeElement.setAttribute('data-heard', this._heard);",
      '}',
    ],
  );

const compiled = describeIr(
  irOfPackage(
    packageOf(
      'wd-row',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, inject } from '@tiny/core';",
        declaration(
          'class TinyField',
          'Component',
          [
            ...drawn('wd-field', '<input #box>'),
            `viewQueries: [${query('box', '["box"]', ', static: true')}]`,
          ],
          ['box;'],
        ),
        declaration(
          'class TinyMark',
          'Directive',
          ['selector: "[wdMark]"'],
          ['box = inject(ElementRef);'],
        ),
        row('TinyRow', 'wd-row', 'TinyField'),
        row('TinyLine', 'wd-line', '["part"]'),
        row('TinyNote', 'wd-note', 'TinyMark'),
      ],
      ['TinyField', 'TinyMark', 'TinyRow', 'TinyLine', 'TinyNote'],
    ),
  ),
  noValues,
);

// Failed while the setter was given the part as its class was made: the part held no field yet, and
// nothing told the setter of it later.
for (const [name, asked, tag] of [
  ['TinyRow', 'a part by its class reads what the part found in its own view', 'INPUT'],
  ['TinyLine', 'a part by its name reads what the part found in its own view', 'INPUT'],
  ['TinyNote', 'a directive reads what it holds', 'WD-FIELD'],
] as const) {
  test(`a setter given ${asked}`, async (t) => {
    const html = await pressed(t, compiled, name, `<${name} />`, []);
    if (html === undefined) return;
    assert.match(html, new RegExp(`data-heard="${tag}"`), html);
  });
}
