// What a copy answers is not left open: an input of a directive its view makes, whatever the
// directive's host reads, and a template of its own handed to a part. What nothing answers stays.
// The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';

const COMPILED = describeIr(
  irOfPackage(
    packageOf(
      'wd-card',
      [
        "import * as i0 from '@tiny/core';",
        declaration(
          'class TinyMark',
          'Directive',
          [
            'selector: "[wd-mark]"',
            'inputs: { tone: "wdTone" }',
            'host: { properties: { "class.wd-mark-on": "tone && _ready" } }',
          ],
          ['tone = "";', '_ready = true;'],
        ),
        declaration('class TinyFrame', 'Component', [
          ...drawn(
            'wd-frame',
            '<section><ng-container *ngTemplateOutlet="content"></ng-container></section>',
          ),
          'inputs: { content: "content" }',
        ]),
        declaration('class TinyCard', 'Component', [
          ...drawn(
            'wd-card',
            '<i wd-mark [wdTone]="tone"></i><ng-template #body><b>Inside</b></ng-template><wd-frame [content]="body"></wd-frame>',
            '.wd-mark-on { color: gold; }',
          ),
          'inputs: { tone: "tone" }',
        ]),
        declaration(
          'class TinyLoose',
          'Component',
          [
            ...drawn('wd-loose', '<i [wdNowhere]="tone"></i><b>{{ outer }}</b>'),
            'inputs: { tone: "tone" }',
          ],
          ['outer;'],
        ),
      ],
      ['TinyMark', 'TinyFrame', 'TinyCard', 'TinyLoose'],
    ),
  ),
  noValues,
);

/** The skeletons the kit asks its agents to fill for `name`. */
const skeletons = (name: string): string[] =>
  COMPILED.files
    .map(({ path }) => path)
    .filter((path) => new RegExp(`/${name}\\.(?:behaviour|values)\\.`).test(path));

test('a copy that answers an input of a directive it makes, and draws a template of its own where a part does, is done', () => {
  const card = componentOf(COMPILED, 'TinyCard');
  // Failed before: `[wdTone]` and `body` were listed open, so the state was `look`.
  assert.deepEqual(card.open, []);
  assert.equal(card.state, 'done');
  assert.equal(card.share, 1);
  // Failed before: a skeleton asked for `body`.
  assert.deepEqual(skeletons('TinyCard'), []);
});

test('an input no directive declares and a member nothing fills stay open', () => {
  const loose = componentOf(COMPILED, 'TinyLoose');
  assert.deepEqual(
    loose.open.map(({ name }) => name),
    ['[wdNowhere]', 'outer'],
  );
  assert.equal(loose.state, 'look');
  assert.notDeepEqual(skeletons('TinyLoose'), []);
});
