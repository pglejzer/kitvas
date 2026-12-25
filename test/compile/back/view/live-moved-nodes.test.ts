// A class that moves what stands in its element, as a button that wraps its text to space it: what
// the view draws later beside that text, and what it takes away, is put and taken where the text is
// now. In a real page: needs Chrome, Edge or Chromium and skips when none starts. The package, the
// class and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Compiled } from '../../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { pressed } from '../../helpers/pressed.ts';

const PUSH = describeIr(
  irOfPackage(
    packageOf(
      'wd-push',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, Renderer2, inject } from '@tiny/core';",
        declaration(
          'class TinyPush',
          'Component',
          [
            ...drawn('wd-push', '@if (busy) {<i>busy</i>}<ng-content></ng-content>'),
            'inputs: { busy: "busy" }',
          ],
          [
            'busy = false;',
            '_host = inject(ElementRef).nativeElement;',
            '_renderer = inject(Renderer2);',
            'ngAfterViewInit() {',
            '  this._host.childNodes.forEach((node) => {',
            '    if (node.nodeType !== 3 || node.textContent.trim() === "") return;',
            "    const around = this._renderer.createElement('span');",
            '    this._renderer.insertBefore(this._host, around, node);',
            '    this._renderer.appendChild(around, node);',
            '  });',
            '}',
          ],
        ),
      ],
      ['TinyPush'],
    ),
  ),
  noValues,
);

/** A person's page: a press makes the button busy, another takes its text away. */
const PAGE = `import { useState } from 'react';
import { TinyPush } from './TinyPush';

export function PushPage() {
  const [step, setStep] = useState(0);
  return (
    <>
      <TinyPush busy={step === 1}>{step < 2 ? 'Save' : null}</TinyPush>
      <button type="button" onClick={() => setStep((now) => now + 1)}>
        next
      </button>
    </>
  );
}
`;

test('what a view draws beside a text its class wrapped stands before the wrapper, and the text leaves from there', async (t) => {
  const files = [...PUSH.files, { path: 'components/PushPage.tsx', text: PAGE }];
  const push: Compiled = { ...PUSH, files };
  const busy = await pressed(t, push, 'PushPage', '<PushPage />', ['button']);
  if (busy === undefined) return;
  // Failed while React was refused the place of a node the class had moved: the whole page was gone.
  assert.match(busy, /<wd-push[^>]*><i[^>]*>busy<\/i><span>Save<\/span><\/wd-push>/, busy);
  const bare = (await pressed(t, push, 'PushPage', '<PushPage />', ['button', 'button'])) ?? '';
  assert.match(bare, /<wd-push[^>]*><span><\/span><\/wd-push>/, bare);
});
