// What a container or a template around an outlet carries beside it: a binding a directive takes
// leaves the outlet drawing its value; an attribute no directive matches leaves a container only
// grouping its children; the framework's component outlet draws the value it holds; and a template
// a directive matches by its attributes alone, where none draws it in place, draws nothing there.
// The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';

/** A component `name` of `selector` drawing `template`, with `inputs` written as its declaration's. */
const component = (name: string, selector: string, template: string, inputs: string[]): string =>
  declaration(
    `class ${name}`,
    'Component',
    [
      ...drawn(selector, template),
      `inputs: { ${inputs.map((one) => `${one}: "${one}"`).join(', ')} }`,
    ],
    inputs.map((one) => `${one} = null;`),
  );

const OUTLETS = packageOf(
  '@tiny/outlets',
  [
    // A mark that takes a value and draws nothing in place.
    declaration('class TinyTag', 'Directive', [
      'selector: "[wdTag]"',
      'inputs: { wdTag: "wdTag" }',
    ]),
    // A mark on a template, matched by its attribute alone, that draws nothing in place.
    declaration('class TinyGhost', 'Directive', ['selector: "[wdGhost]"']),
    // A mark that asks two attributes of a template.
    declaration('class TinyPeek', 'Directive', ['selector: "ng-template[wdPeek][wdPeekSide]"']),
    // An outlet: its class draws views where its element stands.
    declaration(
      'class TinyPlace',
      'Directive',
      ['selector: "[wdPlace]"'],
      ['_view = inject(ViewContainerRef);'],
    ),
    component(
      'TinyTagStar',
      'wd-tag-star',
      '<ng-container *ngTemplateOutlet="empty" [wdTag]="tone"></ng-container>',
      ['empty', 'tone'],
    ),
    component(
      'TinyTagBound',
      'wd-tag-bound',
      '<ng-container [ngTemplateOutlet]="empty" [wdTag]="tone"></ng-container>',
      ['empty', 'tone'],
    ),
    component(
      'TinyTagUnknown',
      'wd-tag-unknown',
      '<ng-container [ngTemplateOutlet]="empty" [zzz]="tone"></ng-container>',
      ['empty', 'tone'],
    ),
    component(
      'TinyRow',
      'wd-row',
      '<ng-container role="row"><b class="wd-row__cell">{{ label }}</b></ng-container>',
      ['label'],
    ),
    component(
      'TinyGrid',
      'wd-grid',
      '<ng-container role="rowgroup">@if (shown) {<ng-container *ngTemplateOutlet="cell"></ng-container>}</ng-container><ng-template #cell><i class="wd-grid__cell">{{ label }}</i></ng-template>',
      ['shown', 'label'],
    ),
    component('TinyHolder', 'wd-holder', '<ng-container wdPlace></ng-container>', []),
    component('TinyFrame', 'wd-frame', '<ng-container *ngComponentOutlet="body"></ng-container>', [
      'body',
    ]),
    component(
      'TinyPanel',
      'wd-panel',
      '@if (shown) {<ng-template #header><ng-container *ngComponentOutlet="body"></ng-container></ng-template><ng-container *ngTemplateOutlet="header"></ng-container>}',
      ['shown', 'body'],
    ),
    component(
      'TinyFrameGiven',
      'wd-frame-given',
      '<ng-container *ngComponentOutlet="body; inputs: given"></ng-container>',
      ['body', 'given'],
    ),
    component(
      'TinyMenuGhost',
      'wd-menu-ghost',
      '<ul><li class="wd-menu-ghost__entry">{{ label }}<ng-template wdGhost><span>{{ label }}</span></ng-template></li></ul>',
      ['label'],
    ),
    component(
      'TinyListPeek',
      'wd-list-peek',
      '<ul>@for (row of rows; track row) {<li>{{ row }}<ng-template wdPeek wdPeekSide><i>{{ row }}</i></ng-template></li>}</ul>',
      ['rows'],
    ),
    component(
      'TinyHolderTemplate',
      'wd-holder-template',
      '<div><ng-template wdPlace></ng-template></div>',
      [],
    ),
  ],
  [
    'TinyFrame',
    'TinyFrameGiven',
    'TinyGhost',
    'TinyGrid',
    'TinyHolder',
    'TinyHolderTemplate',
    'TinyListPeek',
    'TinyMenuGhost',
    'TinyPanel',
    'TinyPeek',
    'TinyPlace',
    'TinyRow',
    'TinyTag',
    'TinyTagBound',
    'TinyTagStar',
    'TinyTagUnknown',
  ],
);

const IR = irOfPackage(OUTLETS);

const named = (name: string): IrComponent => componentIn(IR, name);

/** The nodes `name` draws, as text. */
const drawnBy = (name: string): string => JSON.stringify(named(name).template);

/** An outlet node that draws the input `name`. */
const outletOf = (name: string): RegExp =>
  new RegExp(`"kind":"outlet","expr":\\{"kind":"read","from":"prop","name":"${name}"\\}`);

test("a binding a directive takes on a template outlet on the container's own line leaves the outlet drawing its value", () => {
  // Failed while any other binding on the container left the outlet unread.
  assert.deepEqual(named('TinyTagStar').open, []);
  assert.match(drawnBy('TinyTagStar'), outletOf('empty'));
});

test('a binding a directive takes on a bound template outlet leaves the outlet drawing its value', () => {
  assert.deepEqual(named('TinyTagBound').open, []);
  assert.match(drawnBy('TinyTagBound'), outletOf('empty'));
});

test('a binding no directive takes on a template outlet stays open', () => {
  assert.ok(named('TinyTagUnknown').open.length > 0);
});

test('a container with an attribute no directive matches only groups its children', () => {
  // Failed while a container was read as grouping only with no attribute at all.
  assert.deepEqual(named('TinyRow').open, []);
  assert.match(drawnBy('TinyRow'), /"tag":"b"/);
});

test('a container with such an attribute groups a condition that draws a template of its own', () => {
  assert.deepEqual(named('TinyGrid').open, []);
  assert.match(drawnBy('TinyGrid'), /"kind":"draw","fragment":"cell"/);
});

test('a container with the attribute of an outlet directive stays an outlet slot', () => {
  assert.match(drawnBy('TinyHolder'), /"kind":"slot"/);
});

test('the component outlet draws the value it holds in its place', () => {
  // Failed while the component outlet was named nowhere: the container stayed open.
  assert.deepEqual(named('TinyFrame').open, []);
  assert.match(drawnBy('TinyFrame'), outletOf('body'));
});

test('the component outlet inside a named template drawn under a condition draws the value it holds', () => {
  assert.deepEqual(named('TinyPanel').open, []);
  assert.match(drawnBy('TinyPanel'), outletOf('body'));
});

test('the component outlet given inputs beside its value stays open', () => {
  assert.ok(named('TinyFrameGiven').open.length > 0);
});

test('a template a directive matches by its attribute alone, drawing nothing in place, draws nothing there', () => {
  // Failed while a template was handed on only when an input of it was bound.
  assert.deepEqual(named('TinyMenuGhost').open, []);
  assert.doesNotMatch(drawnBy('TinyMenuGhost'), /"tag":"span"/);
});

test('a template two of whose attributes match one selector, inside a loop, draws nothing there', () => {
  assert.deepEqual(named('TinyListPeek').open, []);
  assert.doesNotMatch(drawnBy('TinyListPeek'), /"tag":"i"/);
});

test('a template whose directive draws views in place stays an outlet slot', () => {
  assert.match(drawnBy('TinyHolderTemplate'), /"kind":"slot"/);
});
