// A view a class makes from code of a template its own view draws too, checked at once: the class
// reads the nodes that check drew, moves them to measure them, takes the view away and shows clones
// of them. In a real page: needs Chrome, Edge or Chromium and skips when none starts. The package,
// the class and its names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const CLAMP = describeIr(
  irOfPackage(
    packageOf(
      'wd-clamp',
      [
        "import * as i0 from '@tiny/core';",
        "import { ViewContainerRef, inject } from '@tiny/core';",
        declaration(
          'class TinyClamp',
          'Component',
          [
            ...drawn(
              'wd-clamp',
              [
                '<ng-template #body let-said="said"><b>{{ said }}</b> end</ng-template>',
                '@if (whole()) {<ng-container [ngTemplateOutlet]="body" [ngTemplateOutletContext]="{ said: said }"></ng-container>}',
                '@else {<span #cut></span>}',
                '<button (click)="open()">All</button>',
              ].join(''),
            ),
            'inputs: { said: "said" }',
            'viewQueries: [{ propertyName: "cut", first: true, predicate: ["cut"], descendants: true }, { propertyName: "template", first: true, predicate: ["body"], descendants: true }]',
          ],
          [
            "said = '';",
            'cut;',
            'template;',
            '_open = false;',
            '_place = inject(ViewContainerRef);',
            'whole() {',
            '  return this._open;',
            '}',
            'open() {',
            '  this._open = true;',
            '}',
            'ngAfterViewInit() {',
            '  requestAnimationFrame(() => this._fit());',
            '}',
            '_fit() {',
            '  const view = this._place.createEmbeddedView(this.template, { said: this.said });',
            '  view.detectChanges();',
            '  const nodes = view.rootNodes;',
            "  const ruler = document.createElement('div');",
            '  nodes.forEach((node) => ruler.appendChild(node));',
            '  this._place.remove(this._place.indexOf(view));',
            '  nodes.forEach((node) => this.cut.nativeElement.appendChild(node.cloneNode(true)));',
            '}',
          ],
        ),
      ],
      ['TinyClamp'],
    ),
  ),
  noValues,
);

test('the nodes of a view a class checked are those its template drew with its context, and leave with it', async (t) => {
  const cut = await pressed(t, CLAMP, 'TinyClamp', '<TinyClamp said="Milk" />', []);
  if (cut === undefined) return;
  // Failed while a view's nodes were one comment, drawn or not: the text stayed empty.
  assert.match(cut, /<span[^>]*><b>Milk<\/b> end<\/span><button/, cut);
  assert.doesNotMatch(cut, /contents/, cut);
});

test('the same template drawn by the view reads the context its outlet gives', async (t) => {
  const whole = await pressed(t, CLAMP, 'TinyClamp', '<TinyClamp said="Milk" />', ['button']);
  if (whole === undefined) return;
  assert.match(whole, /<wd-clamp[^>]*><b>Milk<\/b> end<button/, whole);
});
