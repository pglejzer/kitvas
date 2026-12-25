// An output only the class's own code sends, from a listener it adds itself: the view reads and
// calls nothing of the class, and the copy makes it all the same, so the page hears the output.
// Needs Chrome, Edge or Chromium and skips when none starts. The package, the classes and their
// names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { pressed } from '../../helpers/pressed.ts';

const box = (name: string, tag: string, body: string[]): string =>
  declaration(
    `class ${name}`,
    'Component',
    [`selector: "${tag}"`, 'template: "<i>box</i>"', 'outputs: { picked: "picked" }'],
    ['picked = new EventEmitter();', ...body],
  );

const compiled = describeIr(
  irOfPackage(
    packageOf(
      'wd-box',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, EventEmitter, inject } from '@tiny/core';",
        box('TinyBox', 'wd-box', [
          '_host = inject(ElementRef).nativeElement;',
          'ngOnInit() {',
          "  this._host.addEventListener('click', () => this.picked.emit('box'));",
          '}',
        ]),
        box('TinyMute', 'wd-mute', []),
      ],
      ['TinyBox', 'TinyMute'],
    ),
  ),
  noValues,
);

// Failed while a class was made only for what the view reads of it: the page heard nothing.
test('a page hears an output only the class sends', async (t) => {
  const say = "(value) => { document.querySelector('output').append(String(value)); }";
  const code = `<TinyBox onPicked={${say}} /><output />`;
  const html = await pressed(t, compiled, 'TinyBox', code, ['wd-box']);
  if (html === undefined) return;
  assert.match(html, /<output>box<\/output>/, html);
});

test('a class whose code sends none of its outputs is not made for them', () => {
  assert.equal(componentOf(compiled, 'TinyMute').state, 'done');
  const files = compiled.files.map(({ path }) => path);
  assert.ok(files.includes('components/TinyBox.carried.js'), files.join(' '));
  assert.ok(!files.includes('components/TinyMute.carried.js'), files.join(' '));
});
