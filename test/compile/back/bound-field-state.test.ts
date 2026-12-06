// A native field whose template binds its `checked` state and listens to nothing on it (the
// package listens elsewhere) is drawn without React's warning about a controlled field with no
// change handler. It still shows the bound value, and carries no attribute the original lacks. A
// bound value that holds nothing keeps the field controlled, empty.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../src/compile/index.ts';
import {
  component,
  componentOf,
  element,
  input,
  irOf,
  noValues,
  prop,
  property,
} from '../fixtures/ir.ts';
import { drawCopy, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

const OPTION = component('Option', {
  host: { classes: ['wd-option'] },
  props: [input('selected', 'boolean', 'false')],
  template: [
    element('input', 'wd-option-box', [], {
      attributes: { type: 'checkbox' },
      bound: [property('checked', prop('selected'))],
    }),
  ],
});

/** What the console reports while `run` draws. */
async function reported(run: () => Promise<string>): Promise<{ markup: string; errors: string[] }> {
  const errors: string[] = [];
  const original = console.error;
  console.error = (...given: unknown[]): void => {
    errors.push(given.map(String).join(' '));
  };
  try {
    return { markup: await run(), errors };
  } finally {
    console.error = original;
  }
}

test('a bound checked state with no change listener draws with no warning and no readonly', async () => {
  const compiled = describeIr(irOf([OPTION]), noValues);
  const { examples } = componentOf(compiled, 'Option');
  assert.ok(examples.length > 0, 'it has examples');
  for (const example of examples) {
    const { markup, errors } = await reported(() => drawCopy(compiled, 'Option', example));
    assert.deepEqual(errors, [], `"${example.title}" warns: ${errors.join(' | ')}`);
    assert.doesNotMatch(markup, /readonly/i, 'the original holds no readonly attribute');
    assert.match(markup, /<input[^>]*type="checkbox"/);
  }
});

const NOTE = component('Note', {
  host: { classes: ['wd-note'] },
  props: [input('text', 'unknown')],
  template: [
    element('input', 'wd-note-field', [], {
      attributes: { type: 'text' },
      bound: [property('value', prop('text'))],
    }),
  ],
});

test('a bound value that holds nothing keeps the field controlled, empty as the page writes it', async () => {
  const compiled = describeIr(irOf([NOTE]), noValues);
  const [first] = componentOf(compiled, 'Note').examples;
  assert.ok(first, 'it has an example');
  const { markup, errors } = await reported(() =>
    drawCopy(compiled, 'Note', { ...first, code: '<Note />' }),
  );
  // Failed while a value that holds nothing was left out: the field started uncontrolled (no
  // `value` given to React), and React threw on the drawing that later gave it its text.
  assert.match(markup, /<input[^>]*\svalue=""/, markup);
  assert.deepEqual(errors, []);
});

test('a bound checked state still shows the value an example gives', async () => {
  const compiled = describeIr(irOf([OPTION]), noValues);
  const { examples } = componentOf(compiled, 'Option');
  const marked = await Promise.all(
    examples.map(async (example) =>
      /<input[^>]*\schecked(?:=""|\s|>)/.test(await drawCopy(compiled, 'Option', example)),
    ),
  );
  assert.ok(marked.some(Boolean), 'one example shows it checked');
  assert.ok(
    marked.some((one) => !one),
    'one shows it not',
  );
});
