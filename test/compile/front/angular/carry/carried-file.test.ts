// A component's own carried file (`carried-file.ts`): what the class runtime reads of it; and the
// root's: what it gives every copy. The components and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carriedText } from '../../../../../src/compile/domain/front/angular/carry/carried-file.ts';
import {
  declaration,
  declared,
  drawn,
  irOfPackage,
  packageWith,
  typesOf,
} from '../../../helpers/inline-package.ts';

const BRANCH = { name: 'TinyBranch', path: 'components/carried/wd-grove/wd-grove.js' };

// Failed while the file named no list: the class runtime could not tell which input of a parent
// holds the items its parts are drawn for.
test('the carried file of a component that draws a part for each item of a list names the input the list is given by', () => {
  const text = carriedText(BRANCH, [], [], 'buds', undefined, false, undefined);
  assert.match(text, /^export default \{ type: Made, .*, items: "buds" \};$/m);
});

// Failed while the file named no member: the class runtime could not tell which view query asks,
// by a reference name, for the template that holds the copy's view.
test('the carried file of a component whose view query keeps the template of its own view names that member', () => {
  const text = carriedText(BRANCH, [], [], undefined, 'bodyTemplate', false, undefined);
  assert.match(text, /^export default \{ type: Made, .*, viewTemplate: "bodyTemplate" \};$/m);
});

// Failed while the file named no tag: the class runtime could not tell which directive a tag brings.
test('the carried file of a component with several tags names the directives each tag alone brings', () => {
  const twig = { name: 'TinyTwig', path: BRANCH.path };
  const text = carriedText(BRANCH, [], [twig], undefined, undefined, false, {
    'wd-twig': ['TinyTwig'],
  });
  assert.match(
    text,
    /^export default \{ type: Made, .*, onTag: \{ "wd-twig": \[\$directive0\] \} \};$/m,
  );
});

// Failed while the file named no form's directive: the class runtime could not tell which one to make.
test('the carried file of a component on a plain field names the directive that holds its value', () => {
  const twig = { name: 'TinyTwig', path: BRANCH.path };
  const text = carriedText(BRANCH, [], [twig], undefined, undefined, false, undefined, 'TinyTwig');
  assert.match(text, /^export default \{ type: Made, .*, form: "TinyTwig" \};$/m);
});

// Failed while only the function's own code was read: with its parameter written there it was left
// out, though the run calls it with nothing, and a copy's class found no dates to inject.
test('the root gives what a provider function gives whose types say its argument may be left out', () => {
  const names = ['TinyDay', 'provideWdDates', 'provideWdInk'];
  const giving = (name: string): string =>
    `function ${name}(given) { return [{ provide: WD_DATES, useValue: given ?? 'days' }]; }`;
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { InjectionToken, inject } from '@tiny/core';",
    "const WD_DATES = new InjectionToken('dates');",
    giving('provideWdDates'),
    giving('provideWdInk'),
    declaration('class TinyDay', 'Component', drawn('wd-day', '<b>{{ _text() }}</b>'), [
      '_dates = inject(WD_DATES);',
      '_text() {',
      '  return this._dates;',
      '}',
    ]),
  ];
  const types = typesOf(
    [
      ...declared('TinyDay', [], 'cmp', 'wd-day'),
      'declare function provideWdDates(given?: string): Provider[];',
      'declare function provideWdInk(given: string): Provider[];',
    ],
    names,
  );
  const ir = irOfPackage(packageWith('wd-day', 'wd-day', lines, names, types));
  const root = ir.carried?.find((file) => file.path.endsWith('/root.js'))?.text ?? '';
  assert.match(root, /^import \{ provideWdDates as \$p0 \} from /m);
  assert.match(root, /^export const providers = \[\(\) => \$p0\(\)\];$/m);
});

test('the carried file of any other component names none', () => {
  const text = carriedText(BRANCH, [], [], undefined, undefined, false, undefined);
  assert.doesNotMatch(text, /\bitems\b|\bviewTemplate\b|\bonTag\b|\bform\b/);
});
