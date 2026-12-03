// The behaviour skeleton: the members the compiler left open, each named with its source, so the
// file is the whole of what is left to write by hand.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { type Compiled, SKELETON } from '../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../src/compile/domain/back/original.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import { BUTTON, componentOf, irOf, noValues, TOGGLE } from '../fixtures/ir.ts';
import { FLOAT, FORWARD } from '../fixtures/ir-values.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

/** The skeleton in a description, by the component's name. */
const skeletonIn = (compiled: Compiled, name: string): string | undefined =>
  compiled.files.find((file) => file.path === `components/${name}.behaviour.ts`)?.text;

const skeletonOf = (component: IrComponent): string | undefined =>
  skeletonIn(describeIr(irOf([component]), noValues), component.name);

test('the skeleton starts with SKELETON and names each open member with its source', () => {
  const text = skeletonOf(TOGGLE) ?? '';
  assert.equal(text.split('\n')[0], SKELETON);
  for (const entry of TOGGLE.open) {
    assert.ok(text.includes(entry.name), `${entry.name} is named`);
    assert.ok(text.includes(entry.source), `the source of ${entry.name} is given`);
  }
  assert.equal(skeletonOf(BUTTON), undefined, 'nothing open, no skeleton');
});

test("a file name with a line break stays in the skeleton's comment", () => {
  const origin: IrComponent['origin'] = { file: "dist/x.mjs\nfetch('/x');//", kind: 'component' };
  const lines = (skeletonOf({ ...TOGGLE, origin }) ?? '').split('\n');
  assert.equal(lines[2], "import type { ToggleProps } from './Toggle';");
});

test('a state starts at its rest', () => {
  const text = skeletonOf(TOGGLE) ?? '';
  assert.match(text, /\b_on: false\b/);
  assert.match(text, /\b_picked: null\b/);
  const { open } = componentOf(describeIr(irOf([TOGGLE]), noValues), 'Toggle');
  assert.ok(open.some((entry) => entry.name === '_on' && entry.rest === false));
  assert.ok(open.some((entry) => entry.name === '_picked' && entry.rest === null));
  const flip = open.filter((entry) => entry.name === '_flip');
  assert.ok(flip.length > 0 && flip.every((entry) => entry.called && entry.rest === undefined));
});

/** What the comment above a measured member says. */
const MEASURED = /measured in the package's own render/i;

/** The line above a member's own line in a skeleton. */
function lineAbove(text: string, member: string): string {
  const lines = text.split('\n');
  const index = lines.findIndex((line) => line.startsWith(`    ${member}: `));
  assert.ok(index > 0, `${member} is in the skeleton`);
  return lines[index - 1] ?? '';
}

/** The package drew `name`'s one example as `html`, its instance holding `values`. */
const drewOne =
  (name: string, html: string, values: Record<string, unknown>) =>
  (component: string): Drawn | undefined =>
    component === name ? { html: `${html}\n`, values } : undefined;

test('the skeleton writes a measured member as its value at rest and says it was measured', () => {
  const html = `<button type="button" class="wd-toggle wd-toggle-on" aria-pressed="true" ${SCOPE_MARK}="Toggle"><span class="wd-picked">Two</span></button>`;
  const drawn = drewOne('Toggle', html, { _on: true, _picked: 'Two' });
  const text = skeletonIn(describeIr(irOf([TOGGLE]), noValues, drawn), 'Toggle') ?? '';
  assert.equal(text.split('\n')[0], SKELETON, 'a member is still left to write');
  assert.match(text, /^ {4}_on: true\b/m);
  assert.match(text, /^ {4}_picked: "Two"/m);
  assert.match(lineAbove(text, '_on'), MEASURED);
  assert.match(lineAbove(text, '_picked'), MEASURED);
  // Only a listener calls it: the package's render holds nothing of it.
  assert.doesNotMatch(lineAbove(text, '_flip'), MEASURED);
});

test('a measured member the view calls is a function that returns it', async () => {
  const html = `<div class="wd-float wd-float-up" ${SCOPE_MARK}="Float"><label class="wd-float-label wd-float-label-up"></label></div>`;
  const drawn = drewOne('Float', html, { _floats: true, _ready: false });
  const compiled = describeIr(irOf([FLOAT]), noValues, drawn);
  const text = skeletonIn(compiled, 'Float') ?? '';
  assert.match(lineAbove(text, '_floats'), MEASURED);
  assert.match(lineAbove(text, '_ready'), MEASURED);
  const [atRest] = componentOf(compiled, 'Float').examples;
  assert.ok(atRest !== undefined, 'Float has an example');
  // The copy calls each one as the view does, with no agent, and draws what the package drew.
  const copy = await drawCopy(compiled, 'Float', atRest);
  assert.ok(sameMarkup(copy, html), `copy:    ${copy}\npackage: ${html}`);
});

test('a measured member the view calls with two sets of arguments answers each set with its own value', async () => {
  // The package answered the first call true and the second false, so the element the second one
  // decides is not there. Its running code also put a class on the host that no binding names:
  // it is a fact only when the compiler's drawing with the package's values answers each set as
  // the package did, and so draws the same elements.
  const html = `<div class="wd-forward wd-forward-touched wd-forward-ready" ${SCOPE_MARK}="Forward"></div>`;
  const values = { '_forwards("touched")': true, '_forwards("dirty")': false };
  const compiled = describeIr(irOf([FORWARD]), noValues, drewOne('Forward', html, values));
  assert.match(lineAbove(skeletonIn(compiled, 'Forward') ?? '', '_forwards'), MEASURED);
  const [atRest] = componentOf(compiled, 'Forward').examples;
  assert.ok(atRest !== undefined, 'Forward has an example');
  // The skeleton returns by its arguments, and the view holds the class: the copy is the package's.
  const copy = await drawCopy(compiled, 'Forward', atRest);
  assert.ok(sameMarkup(copy, html), `copy:    ${copy}\npackage: ${html}`);
});
