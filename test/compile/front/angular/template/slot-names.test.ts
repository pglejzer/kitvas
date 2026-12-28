// What the slots of a component are called in its copy: by what their selectors ask of a page's
// element, never by the element's own tag alone. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

const RESULT = irOfPackage(
  packageOf(
    'wd-result',
    [
      "import * as i0 from '@tiny/core';",
      declaration(
        'class TinyResult',
        'Component',
        drawn(
          'wd-result',
          ['div[wd-result-title]', 'div[wd-result-extra]', 'wd-result-note, [wd-result-note]', 'p']
            .map((select) => `<ng-content select="${select}"></ng-content>`)
            .join(''),
        ),
      ),
    ],
    ['TinyResult'],
  ),
);

// Failed while a slot took its selector's first word: the first two were `div` and `div2`.
test('a slot that asks for a tag with an attribute is named by the attribute', () => {
  assert.deepEqual(
    componentIn(RESULT, 'TinyResult').slots.map(({ name }) => name),
    ['wdResultTitle', 'wdResultExtra', 'wdResultNote', 'p'],
  );
});
