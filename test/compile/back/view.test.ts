// The copy (the compiled view, drawn by React) and the original (the source's template filled by
// the compiler) are two readings of one IR: for each shape, every example draws the same markup in
// both.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  ACTION,
  BUTTON,
  CARD,
  CARD_TITLE,
  CHIP,
  componentOf,
  irOf,
  LEVEL,
  noValues,
  PANEL,
  ROW,
  TOGGLE,
  TOOLBAR,
} from '../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

type Drawn = { title: string; copy: string; original: string };

/** Draws each example of `name` both ways and holds the two alike; each must have an original. */
async function drawnAlike(name: string, components: IrComponent[]): Promise<Drawn[]> {
  const compiled = describeIr(irOf(components), noValues);
  const { examples } = componentOf(compiled, name);
  assert.ok(examples.length > 0, `${name} has examples`);
  assert.deepEqual(
    examples.flatMap((example) =>
      example.original === null ? [`${example.title}: ${example.notCompared}`] : [],
    ),
    [],
    'every example has an original',
  );
  const drawn: Drawn[] = [];
  for (const example of examples) {
    const copy = await drawCopy(compiled, name, example);
    const original = example.original ?? '';
    assert.ok(
      sameMarkup(copy, original),
      `${name}, "${example.title}":\ncopy:     ${copy}\noriginal: ${original}`,
    );
    drawn.push({ title: example.title, copy, original });
  }
  return drawn;
}

test('a host with two tags and a boolean class is drawn alike in the copy and the original', async () => {
  const drawn = await drawnAlike('Button', [BUTTON]);
  assert.ok(
    drawn.some((one) => one.copy.startsWith('<a ')),
    'the second tag is drawn',
  );
  assert.ok(
    drawn.some((one) => one.copy.includes('wd-raised')),
    'the boolean class is drawn',
  );
});

test('named slots with a condition, a list and a switch are drawn alike in the copy and the original', async () => {
  const drawn = await drawnAlike('Panel', [PANEL]);
  const copies = drawn.map((one) => one.copy).join('\n');
  for (const part of ['Untitled', 'Nothing yet', 'wd-dot', 'wd-panel-body', 'wd-dot-small'])
    assert.ok(copies.includes(part), `${part} is drawn`);
});

test('a component that draws another is drawn alike in the copy and the original', async () => {
  const [first] = await drawnAlike('Card', [CARD, CARD_TITLE]);
  assert.match(first?.copy ?? '', /<h2 [^>]*wd-card-title[^>]*>Card title<\/h2>/);
  assert.match(first?.copy ?? '', /wd-centered/);
});

test('a component that draws another with its second tag is drawn alike in the copy and the original', async () => {
  const [first] = await drawnAlike('Toolbar', [TOOLBAR, BUTTON]);
  assert.match(first?.copy ?? '', /<a [^>]*wd-button[^>]*>Home<\/a>/);
});

test('a state at rest null and one at rest false are drawn alike in the copy and the original', async () => {
  const [first] = await drawnAlike('Toggle', [TOGGLE]);
  assert.match(first?.copy ?? '', /aria-pressed="false"/);
  assert.match(first?.copy ?? '', />Pick</);
  assert.doesNotMatch(first?.copy ?? '', /wd-toggle-on/);
});

test('a read of the host tag is drawn alike in the copy and the original', async () => {
  const drawn = await drawnAlike('Action', [ACTION]);
  const button = drawn.find((one) => one.copy.startsWith('<button'));
  const link = drawn.find((one) => one.copy.startsWith('<a '));
  assert.match(button?.copy ?? '', /type="button"/);
  assert.doesNotMatch(button?.copy ?? '', /wd-action-arrow/);
  assert.match(link?.copy ?? '', /wd-action-arrow/);
  assert.doesNotMatch(link?.copy ?? '', /type=/);
});

test('an outlet as the default slot is drawn alike in the copy and the original', async () => {
  const [first] = await drawnAlike('Row', [ROW]);
  assert.match(first?.copy ?? '', /^<div [^>]*role="row"[^>]*>Row<\/div>$/);
});

test('a class and an id whose members are open with look false are left out of the original, and the view still reads them', () => {
  const compiled = describeIr(irOf([CHIP]), noValues);
  const view = compiled.files.find((file) => file.path === 'components/Chip.tsx')?.text ?? '';
  // The copy writes both once the behaviour file gives them a value; the original never does.
  assert.match(view, /self\._animating/);
  assert.match(view, /self\._uid/);
  const { examples } = componentOf(compiled, 'Chip');
  assert.ok(examples.length > 0);
  for (const { original } of examples) {
    assert.ok(original !== null, 'the example has an original');
    assert.doesNotMatch(original, /wd-chip-animating/);
    assert.doesNotMatch(original, /\sid=/);
  }
});

test('a unary plus is a number in the copy as in the original', async () => {
  const [first] = await drawnAlike('Level', [LEVEL]);
  assert.match(first?.copy ?? '', /aria-valuenow="5"/);
});

test("a package's version with a line break stays in the view's first comment", () => {
  const source = { package: 'tiny-widgets', version: "1.0.0\nfetch('/x');//" };
  const ir = { ...irOf([BUTTON]), source };
  const view = describeIr(ir, noValues).files.find((file) => file.path === 'components/Button.tsx');
  const lines = (view?.text ?? '').split('\n');
  assert.match(lines[0] ?? '', /^\/\/ Compiled from tiny-widgets 1\.0\.0/);
  assert.equal(lines[1], "import type { HTMLAttributes, ReactNode } from 'react';");
});
