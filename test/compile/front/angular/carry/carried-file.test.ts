// A component's own carried file (`carried-file.ts`): what the class runtime reads of it. The
// components and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carriedText } from '../../../../../src/compile/domain/front/angular/carry/carried-file.ts';

const BRANCH = { name: 'TinyBranch', path: 'components/carried/wd-grove/wd-grove.js' };

// Failed while the file named no list: the class runtime could not tell which input of a parent
// holds the items its parts are drawn for.
test('the carried file of a component that draws a part for each item of a list names the input the list is given by', () => {
  const text = carriedText(BRANCH, [], [], 'buds', undefined);
  assert.match(text, /^export default \{ type: Made, .*, items: "buds" \};$/m);
});

// Failed while the file named no member: the class runtime could not tell which view query asks,
// by a reference name, for the template that holds the copy's view.
test('the carried file of a component whose view query keeps the template of its own view names that member', () => {
  const text = carriedText(BRANCH, [], [], undefined, 'bodyTemplate');
  assert.match(text, /^export default \{ type: Made, .*, viewTemplate: "bodyTemplate" \};$/m);
});

test('the carried file of any other component names none', () => {
  const text = carriedText(BRANCH, [], [], undefined, undefined);
  assert.doesNotMatch(text, /\bitems\b|\bviewTemplate\b/);
});
