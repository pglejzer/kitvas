// `trialKit`, the tidy rounds: a component whose rounds ended inside a component of another family is
// drawn once more in plainer places, and the last write holds the one that drew; and the round after
// them, which gives a component that drew only words an element. The package and its components are
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../src/compile/index.ts';
import type { DrawnExample } from '../../../../src/kit/ports/draw.ts';
import {
  describedOf,
  drawing,
  examplesOf,
  npmProject,
  type Page,
  piece,
  trial,
} from './trial-fixtures.ts';

const PICKER = piece('Picker', 'Picker');
const DIALOG: DescribedComponent = {
  ...piece('Dialog', 'Dialog'),
  props: [{ name: 'open', type: 'boolean' }],
};

/** A dialog shows nothing until it is open or a picker gives it the context it reads. */
const dialogPage = ({ code }: Page): Partial<DrawnExample> => {
  if (code.includes('<Picker')) return { provides: { Picker: [1] } };
  return code.includes('<Dialog open')
    ? {}
    : { tags: {}, content: false, misses: { Dialog: [1] }, rendered: { Dialog: '' } };
};

test('a component that drew only its words is drawn once more holding an element, and the last write holds that example', async () => {
  const fade: DescribedComponent = { ...piece('Fade', 'Fade'), open: ['category'] };
  const project = npmProject([PICKER, fade]);
  const { calls, draw } = drawing(({ code }) =>
    code.includes('<Fade')
      ? { tags: {}, rendered: { Fade: code.includes('<button') ? 'button' : '#text' } }
      : {},
  );
  const report = await trial(project, describedOf([PICKER, fade]), draw);
  // Round 0, the probe with no mark, then the element; the one that drew an element costs no page.
  assert.deepEqual(
    calls.map((call) => call.keys),
    [undefined, ['Fade.1'], ['Fade.1']],
  );
  assert.deepEqual(
    examplesOf(project, 'Fade').map((one) => one.code),
    ['<Fade><button type="button">Fade</button></Fade>'],
  );
  assert.deepEqual(report.open, []);
  // The button is not its own: it names no category.
  assert.deepEqual(report.categorised, []);
});

test('the last write holds the tidy example, drawn after the rounds', async () => {
  const project = npmProject([PICKER, DIALOG]);
  const codes: string[] = [];
  const { draw } = drawing((page) => {
    codes.push(page.code);
    return dialogPage(page);
  });
  const report = await trial(project, describedOf([PICKER, DIALOG]), draw);
  assert.ok(codes.includes('<Picker><Dialog>Dialog</Dialog></Picker>'), codes.join('\n'));
  assert.equal(codes.at(-1), '<Dialog open>Dialog</Dialog>');
  assert.deepEqual(
    examplesOf(project, 'Dialog').map((one) => [one.code, one.imports]),
    [['<Dialog open>Dialog</Dialog>', ['Dialog']]],
  );
  assert.deepEqual(report.open, []);
});
