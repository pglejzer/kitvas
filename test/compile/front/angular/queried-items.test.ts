// What a component's copy reads of each part its content query finds, when its code keeps them in
// a member its drawing reads. A part whose class keeps its own template of what it is given (a
// view query of the template that holds its content) gives that member to its parent: where the
// parent's template draws it through an outlet, the copy draws the children the part was given. A
// value the parent's code sets on each part, in a loop over the parts, to the part's place among
// them, is that place in the copy, for any number of parts. The package is invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** A page that keeps its content for its wizard; a wizard that draws a dot and a panel for each. */
const WIZARD = packageOf(
  '@tiny/wizard',
  [
    declaration(
      'class TinyPage',
      'Component',
      [
        ...drawn('wd-page', '<ng-template><ng-content></ng-content></ng-template>'),
        'inputs: { label: "label" }',
        'viewQueries: [{ propertyName: "content", first: true, predicate: TemplateRef, descendants: true, static: true }]',
      ],
      ["label = '';", 'content;', 'index = signal(-1);'],
    ),
    declaration(
      'class TinyWizard',
      'Component',
      [
        ...drawn(
          'wd-wizard',
          [
            '<div class="wd-wizard__dots">@for (page of pages; track page) {<span class="wd-wizard__dot">{{ page.index() + 1 }}</span>}</div>',
            '<div class="wd-wizard__panels">@for (page of pages; track page) {<div class="wd-wizard__panel"><ng-container [ngTemplateOutlet]="page.content" /></div>}</div>',
          ].join(''),
        ),
        'host: { classAttribute: "wd-wizard" }',
        'queries: [{ propertyName: "_allPages", predicate: TinyPage, descendants: true }]',
      ],
      [
        '_allPages;',
        'pages = new QueryList();',
        'ngAfterContentInit() {',
        '  this._allPages.changes.pipe(startWith(this._allPages)).subscribe((pages) => {',
        '    this.pages.reset(pages.filter((page) => page._wizard === this));',
        '    this.pages.forEach((page, index) => page.index.set(index));',
        '  });',
        '}',
      ],
    ),
  ],
  ['TinyPage', 'TinyWizard'],
);

const COMPILED = describeIr(irOfPackage(WIZARD), noValues);

/** The wizard's copy drawn with a page for each text. */
async function wizardOf(texts: string[]): Promise<string> {
  const [first] = componentOf(COMPILED, 'TinyWizard').examples;
  assert.ok(first, 'TinyWizard has an example');
  const pages = texts.map((text) => `<TinyPage label="${text}">${text}</TinyPage>`).join('');
  const code = `<TinyWizard>${pages}</TinyWizard>`;
  return drawCopy(COMPILED, 'TinyWizard', { ...first, code, imports: ['TinyWizard', 'TinyPage'] });
}

test("where the parent draws a part's own template of its content, the copy draws what that part was given", async () => {
  const copy = await wizardOf(['First', 'Second']);
  assert.match(
    copy,
    /<div class="wd-wizard__panels"><div class="wd-wizard__panel">First<\/div><div class="wd-wizard__panel">Second<\/div><\/div>/,
    copy,
  );
});

test("a value the parent's code sets on each part to its place among them is that place, for any number of parts", async () => {
  for (const texts of [
    ['First', 'Second'],
    ['First', 'Second', 'Third', 'Fourth'],
  ]) {
    const copy = await wizardOf(texts);
    const dots = texts.map((_text, at) => `<span class="wd-wizard__dot">${at + 1}</span>`).join('');
    assert.ok(copy.includes(`<div class="wd-wizard__dots">${dots}</div>`), copy);
  }
});
