// What the back end gives a component whose view draws nothing but the template its user gives by a
// reference name: each of its own examples gives that template, holding the example's text, in the
// run's markup and in the copy's code, as its user would; a loop of its view draws it for each of the
// three items the list is given. Drawn in a table's head or body, it holds a row with one cell
// holding the text, as HTML keeps only rows there. One that takes content keeps its text there, and
// one whose view draws content of its own in place of a template not given is given none. The
// package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { CompiledExample } from '../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../src/compile/index.ts';
import { componentOf, noValues } from '../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

/** A content query that keeps the first template of the reference name `ref` in `field`. */
const named = (field: string, ref: string): string =>
  `{ propertyName: "${field}", first: true, predicate: ["${ref}"], isSignal: true }`;

const IR = irOfPackage(
  packageOf(
    '@tiny/given',
    [
      "import * as i0 from '@tiny/core';",
      // A pane that draws only the template its user gives by the name `body`.
      declaration(
        'class TinyPane',
        'Component',
        [
          ...drawn(
            'wd-pane',
            '<div class="wd-pane"><ng-container *ngTemplateOutlet="body()"></ng-container></div>',
          ),
          `queries: [${named('body', 'body')}]`,
        ],
        ['body = contentChild("body");'],
      ),
      // A track that draws the template `mark` for each stop of its list.
      declaration(
        'class TinyTrack',
        'Component',
        [
          ...drawn(
            'wd-track',
            '<ol class="wd-track">@for (stop of stops(); track $index) {<li><ng-container *ngTemplateOutlet="mark(); context: { $implicit: stop }"></ng-container></li>}</ol>',
          ),
          'inputs: { stops: { classPropertyName: "stops", publicName: "stops", isSignal: true, isRequired: false, transformFunction: null } }',
          `queries: [${named('mark', 'mark')}]`,
        ],
        ['stops = input();', 'mark = contentChild("mark");'],
      ),
      // A card that takes content beside the template it asks for by name.
      declaration(
        'class TinyCard',
        'Component',
        [
          ...drawn(
            'wd-card',
            '<ng-container *ngTemplateOutlet="head()"></ng-container><ng-content></ng-content>',
          ),
          `queries: [${named('head', 'head')}]`,
        ],
        ['head = contentChild("head");'],
      ),
      // A grid that draws the template `head` in its table's head.
      declaration(
        'class TinyGrid',
        'Component',
        [
          ...drawn(
            'wd-grid',
            '<table class="wd-grid"><thead><ng-container *ngTemplateOutlet="head()"></ng-container></thead></table>',
          ),
          `queries: [${named('head', 'head')}]`,
        ],
        ['head = contentChild("head");'],
      ),
      // A ledger that draws the template `line` in its table's body for each of its rows.
      declaration(
        'class TinyLedger',
        'Component',
        [
          ...drawn(
            'wd-ledger',
            '<table class="wd-ledger"><tbody>@for (row of rows(); track $index) {<ng-container *ngTemplateOutlet="line(); context: { $implicit: row }"></ng-container>}</tbody></table>',
          ),
          'inputs: { rows: { classPropertyName: "rows", publicName: "rows", isSignal: true, isRequired: false, transformFunction: null } }',
          `queries: [${named('line', 'line')}]`,
        ],
        ['rows = input();', 'line = contentChild("line");'],
      ),
      // A field that draws its own input, and in its panel the template `hint` or, without it, its
      // own meter.
      declaration(
        'class TinyField',
        'Component',
        [
          ...drawn(
            'wd-field',
            '<input class="wd-field" type="text" /><div class="wd-panel">@if (hint()) {<ng-container *ngTemplateOutlet="hint()"></ng-container>} @else {<div class="wd-meter">Weak</div>}</div>',
          ),
          `queries: [${named('hint', 'hint')}]`,
        ],
        ['hint = contentChild("hint");'],
      ),
      // A prompt that draws its own question, unless it is given the template `ask`, beside its
      // own two buttons.
      declaration(
        'class TinyPrompt',
        'Component',
        [
          ...drawn(
            'wd-prompt',
            '<div class="wd-prompt"><p class="wd-ask">@if (!ask()) {<span>Sure?</span>} @else {<ng-container *ngTemplateOutlet="ask()"></ng-container>}</p><button type="button">No</button><button type="button">Yes</button></div>',
          ),
          `queries: [${named('ask', 'ask')}]`,
        ],
        ['ask = contentChild("ask");'],
      ),
    ],
    ['TinyCard', 'TinyField', 'TinyGrid', 'TinyLedger', 'TinyPane', 'TinyPrompt', 'TinyTrack'],
  ),
);

const compiled = () => describeIr(IR, noValues);

function atRest(name: string): CompiledExample {
  const found = componentOf(compiled(), name).examples.find((one) => one.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

// Failed while the example gave no template: the run drew an empty pane, an original with no box.
test('a component that draws only a template given by name is given it, with its text, in the run and in the copy', async () => {
  const pane = atRest('TinyPane');
  assert.equal(
    pane.mount.markup,
    '<wd-pane data-kv-scope="TinyPane"><ng-template #body>Tiny pane</ng-template></wd-pane>',
  );
  assert.equal(pane.code, '<TinyPane bodyTemplate={<>Tiny pane</>} />');
  const copy = await drawCopy(compiled(), 'TinyPane', pane);
  assert.match(copy, /<div class="wd-pane">Tiny pane<\/div>/, copy);
});

// Failed while the example gave no template: the run drew three empty stops.
test('a template its view draws in a loop is given once and drawn for each of the three items', async () => {
  const track = atRest('TinyTrack');
  assert.match(track.mount.markup, /^<wd-track \[stops\]="\[[^"]*\]" data-kv-scope="TinyTrack">/);
  assert.match(track.mount.markup, /<ng-template #mark>Tiny track<\/ng-template><\/wd-track>$/);
  assert.match(track.code, /^<TinyTrack markTemplate=\{<>Tiny track<\/>\} stops=\{\[.*\]\} \/>$/);
  const copy = await drawCopy(compiled(), 'TinyTrack', track);
  assert.equal(copy.match(/<li[^>]*>Tiny track<\/li>/g)?.length, 3, copy);
});

// Failed while the template held bare text: a table's head holds rows only, so HTML moved the text
// out of the table.
test('a template drawn in a table head is given as a row with one cell holding the text', async () => {
  const grid = atRest('TinyGrid');
  assert.equal(
    grid.mount.markup,
    '<wd-grid data-kv-scope="TinyGrid"><ng-template #head><tr><td>Tiny grid</td></tr></ng-template></wd-grid>',
  );
  assert.equal(grid.code, '<TinyGrid headTemplate={<><tr><td>Tiny grid</td></tr></>} />');
  const copy = await drawCopy(compiled(), 'TinyGrid', grid);
  assert.match(copy, /<thead><tr><td>Tiny grid<\/td><\/tr><\/thead>/, copy);
});

// Failed while the template held bare text: a table's body holds rows only.
test('a template drawn in a table body for each item is given as a row and drawn for each of the three', async () => {
  const ledger = atRest('TinyLedger');
  assert.match(ledger.mount.markup, /^<wd-ledger \[rows\]="\[[^"]*\]" data-kv-scope="TinyLedger">/);
  assert.match(
    ledger.mount.markup,
    /<ng-template #line><tr><td>Tiny ledger<\/td><\/tr><\/ng-template><\/wd-ledger>$/,
  );
  const copy = await drawCopy(compiled(), 'TinyLedger', ledger);
  assert.match(copy, /<tbody>(?:<tr><td>Tiny ledger<\/td><\/tr>){3}<\/tbody>/, copy);
});

test('a component that takes content is given no template: its text stands in its content', () => {
  const card = atRest('TinyCard');
  assert.doesNotMatch(card.mount.markup, /ng-template/);
  assert.doesNotMatch(card.code, /headTemplate/);
});

// Failed while every template drawn by name was given: the filler text stood in the panel in place
// of the field's own meter.
test('a template drawn in place of content of its own, in the first branch of a condition, is not given', () => {
  const field = atRest('TinyField');
  assert.doesNotMatch(field.mount.markup, /ng-template/);
  assert.doesNotMatch(field.code, /hintTemplate/);
});

// Failed while every template drawn by name was given: the filler text stood in place of the
// prompt's own question.
test('a template drawn in the last branch of a condition whose first draws content of its own is not given', () => {
  const prompt = atRest('TinyPrompt');
  assert.doesNotMatch(prompt.mount.markup, /ng-template/);
  assert.doesNotMatch(prompt.code, /askTemplate/);
});
