// What a component's copy reads of each part its code keeps, for a member the part's class computes
// in one expression from the parent it injects and from itself: the copy works it out on each kept
// part, the parent's inputs read in the parent and the part's own inputs and index read of the part,
// so it follows the parent's own value for any number of parts. A member whose expression reads
// what the kept part does not give (a state of its own, a member of the parent that is no input) is
// not worked out. The package is invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { KEPT_ITEM } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/**
 * A page that keeps its content for its wizard and computes from the wizard it injects whether it
 * is the current one, whether it may be skipped, whether it is done (a state of its own) and
 * whether it is the last (a count its wizard's code keeps); a wizard that draws a dot for each page
 * it keeps, marked by what each page computes.
 */
const WIZARD = packageOf(
  '@tiny/wizard',
  [
    declaration(
      'class TinyPage',
      'Component',
      [
        ...drawn('wd-page', '<ng-template><ng-content></ng-content></ng-template>'),
        'inputs: { label: "label", optional: "optional" }',
        'viewQueries: [{ propertyName: "content", first: true, predicate: TemplateRef, descendants: true, static: true }]',
      ],
      [
        '_wizard = inject(TinyWizard);',
        "label = '';",
        'optional = false;',
        'content;',
        'index = signal(-1);',
        '_done = signal(false);',
        'isCurrent = computed(() => this._wizard.current === this.index(), ...(ngDevMode ? [{',
        '  debugName: "isCurrent"',
        '}] : []));',
        'isSkippable = computed(() => this.optional && this._wizard.current < this.index());',
        'isDone = computed(() => this._done());',
        'isLast = computed(() => this._wizard.count - 1 === this.index());',
      ],
    ),
    declaration(
      'class TinyWizard',
      'Component',
      [
        ...drawn(
          'wd-wizard',
          '<div class="wd-wizard__dots">@for (page of pages; track page) {<span class="wd-wizard__dot" [class.wd-wizard__dot--current]="page.isCurrent()" [class.wd-wizard__dot--skippable]="page.isSkippable()" [class.wd-wizard__dot--done]="page.isDone()" [class.wd-wizard__dot--last]="page.isLast()">{{ page.label }}</span>}</div>',
        ),
        'inputs: { current: "current" }',
        'host: { classAttribute: "wd-wizard" }',
        'queries: [{ propertyName: "_allPages", predicate: TinyPage, descendants: true }]',
      ],
      [
        'current = 0;',
        'count = 0;',
        '_allPages;',
        'pages = new QueryList();',
        'ngAfterContentInit() {',
        '  this._allPages.changes.pipe(startWith(this._allPages)).subscribe((pages) => {',
        '    this.pages.reset(pages.filter((page) => page._wizard === this));',
        '    this.pages.forEach((page, index) => page.index.set(index));',
        '    this.count = this.pages.length;',
        '  });',
        '}',
      ],
    ),
  ],
  ['TinyPage', 'TinyWizard'],
);

const IR = irOfPackage(WIZARD);
const COMPILED = describeIr(IR, noValues);

/** The kept part, as a computed member reads its own members of it. */
const ITEM = { kind: 'read', from: 'local', name: KEPT_ITEM } as const;
/** The page's own index, which the wizard's code sets: a call of the kept part's member. */
const INDEX = {
  kind: 'call',
  callee: { kind: 'member', object: ITEM, name: 'index' },
  args: [],
} as const;
/** The wizard's input, read in the wizard. */
const CURRENT = { kind: 'read', from: 'prop', name: 'current' } as const;

const LABELS = ['One', 'Two', 'Three'];

/** The wizard's dots, as its copy draws them with every page optional and `current` given. */
async function dotsOf(current: number): Promise<string> {
  const [first] = componentOf(COMPILED, 'TinyWizard').examples;
  assert.ok(first, 'TinyWizard has an example');
  const pages = LABELS.map((text) => `<TinyPage label="${text}" optional>${text}</TinyPage>`);
  const code = `<TinyWizard current={${current}}>${pages.join('')}</TinyWizard>`;
  const copy = await drawCopy(COMPILED, 'TinyWizard', {
    ...first,
    code,
    imports: ['TinyWizard', 'TinyPage'],
  });
  const dots = /<div class="wd-wizard__dots">[\s\S]*?<\/div>/.exec(copy)?.[0];
  assert.ok(dots, copy);
  return dots;
}

/** The dots the package draws: the current one marked, and each optional one after it. */
const expectedDots = (current: number): string =>
  `<div class="wd-wizard__dots">${LABELS.map((text, at) => {
    const marks = [
      ...(at === current ? ['wd-wizard__dot--current'] : []),
      ...(current < at ? ['wd-wizard__dot--skippable'] : []),
    ];
    return `<span class="${['wd-wizard__dot', ...marks].join(' ')}">${text}</span>`;
  }).join('')}</div>`;

test("a part's member its class computes in one expression from its parent's inputs and its own members is read on each kept part", () => {
  assert.deepEqual(componentIn(IR, 'TinyWizard').stand.queried?.computed, {
    isCurrent: { kind: 'binary', op: '===', left: CURRENT, right: INDEX },
    isSkippable: {
      kind: 'binary',
      op: '&&',
      left: { kind: 'member', object: ITEM, name: 'optional' },
      right: { kind: 'binary', op: '<', left: CURRENT, right: INDEX },
    },
  });
});

test("the copy marks the part its parent's own value selects, and the mark moves with that value", async () => {
  for (const current of [0, 2]) {
    const dots = await dotsOf(current);
    const expected = expectedDots(current);
    assert.ok(
      sameMarkup(dots, expected),
      `current ${current}\ncopy:     ${dots}\nexpected: ${expected}`,
    );
  }
});

test('a member computed from a state of the part, or from a member of the parent that is no input, is not worked out', async () => {
  const computed = componentIn(IR, 'TinyWizard').stand.queried?.computed ?? {};
  assert.equal(Object.hasOwn(computed, 'isDone'), false);
  assert.equal(Object.hasOwn(computed, 'isLast'), false);
  // The copy draws neither mark on any dot: the kept part gives neither member.
  assert.doesNotMatch(await dotsOf(0), /wd-wizard__dot--(?:done|last)/);
});
