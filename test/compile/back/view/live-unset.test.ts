// A member only another code of the package sets (the one that opens the component): until then its
// view reads undefined, as in the package, though the compiler knows it standing alone as null. A
// view that tells the two apart draws what the package draws. Needs Chrome, Edge or Chromium and skips when none starts. The package, the class and
// their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { pressed } from '../../helpers/pressed.ts';

const compiled = describeIr(
  irOfPackage(
    packageOf(
      'wd-note',
      [
        "import * as i0 from '@tiny/core';",
        'class TinyMarker {\n  mark(icon) {\n    this.note.icon = icon;\n  }\n}',
        declaration(
          'class TinyNote',
          'Component',
          drawn(
            'wd-note',
            '<b (click)="grow()">{{ size }}</b>@if (icon !== null) {<i class="wd-icon">!</i>}@if (hint !== null) {<u>?</u>}',
          ),
          ['icon;', 'hint = null;', 'size = 1;', 'grow() {', '  this.size += 1;', '}'],
        ),
      ],
      ['TinyNote'],
    ),
  ),
  noValues,
);

// Failed while null stood in for each member the class held undefined.
test('a member nothing has set yet is undefined to its view, one its class holds null is null', async (t) => {
  const html = await pressed(t, compiled, 'TinyNote', '<TinyNote />', ['b']);
  if (html === undefined) return;
  assert.match(html, /<b>2<\/b><i class="wd-icon">!<\/i><\/wd-note>/, html);
});
