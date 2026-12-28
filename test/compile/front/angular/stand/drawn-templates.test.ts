// The Angular front end's reading of a part whose view is only a template of its content, which a
// view query of its own keeps by a reference name, and of the parent whose content query finds such
// parts and draws each one's template where it stands. The framework never draws the part's content
// where the part stands, only where that parent draws its template: the part stands in that parent
// (around what it took from elsewhere), and the parent is given three of the part, each with its
// text. Two shapes: a parent that maps its parts to their templates in its code and draws the list,
// and one that draws the member of each part it finds in its view; such a parent's class answers
// the content query its view reads. The packages are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample } from '../../../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import { LEAVES } from '../../../helpers/carried-package.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

/** A view that is only a template of the content, which `field` keeps by the name `ref`. */
const onlyContent = (tag: string, ref: string, field: string): string[] => [
  ...drawn(tag, `<ng-template #${ref}><ng-content></ng-content></ng-template>`),
  `viewQueries: [{ propertyName: "${field}", first: true, predicate: ["${ref}"], descendants: true, isSignal: true }]`,
];

/** A content query that keeps every match of `predicate` in `field`. */
const every = (field: string, predicate: string): string =>
  `queries: [{ propertyName: "${field}", predicate: ${predicate}, descendants: true, isSignal: true }]`;

/**
 * Panes: a pane is only its content's template; the panes map the panes they find to their
 * templates in their code and draw that list; a tally finds panes too and only counts them. A strip
 * that takes content; a slide that cannot stand outside the strip, whose view is only its content's
 * template; thumbs that stand in the strip and draw each slide's template they find in their view;
 * cards that draw each card's template they find, or their content when they find none;
 * a strip row that keeps a template by a name on an element, not a template, which nothing draws.
 */
const PANES = packageOf(
  '@tiny/panes',
  [
    "import * as i0 from '@tiny/core';",
    "import { computed, contentChildren, inject, viewChild } from '@tiny/core';",
    declaration('class TinyPane', 'Component', onlyContent('wd-pane', 'body', 'bodyTemplate'), [
      'bodyTemplate = viewChild("body");',
    ]),
    declaration(
      'class TinyPanes',
      'Component',
      [
        ...drawn(
          'wd-panes',
          '@for (pane of panes(); track $index) {<div class="wd-panes__pane"><ng-container *ngTemplateOutlet="pane"></ng-container></div>}',
        ),
        every('paneItems', 'TinyPane'),
      ],
      [
        'paneItems = contentChildren(TinyPane);',
        'panes = computed(() => this.paneItems().map((pane) => pane.bodyTemplate()));',
      ],
    ),
    declaration(
      'class TinyTally',
      'Component',
      [
        ...drawn('wd-tally', '<span class="wd-tally__count">{{ count() }}</span>'),
        every('items', 'TinyPane'),
      ],
      ['items = contentChildren(TinyPane);', 'count = computed(() => this.items().length);'],
    ),
    declaration('class TinyStrip', 'Component', [
      ...drawn('wd-strip', '<div class="wd-strip__track"><ng-content></ng-content></div>'),
    ]),
    declaration('class TinySlide', 'Component', onlyContent('wd-slide', 'content', 'templateRef'), [
      'strip = inject(TinyStrip);',
      'templateRef = viewChild("content");',
    ]),
    declaration(
      'class TinyThumbs',
      'Component',
      [
        ...drawn(
          'wd-thumbs',
          '@for (item of slides(); track item) {<span class="wd-thumbs__item"><ng-container *ngTemplateOutlet="item.templateRef()"></ng-container></span>}',
        ),
        every('slides', 'TinySlide'),
      ],
      ['strip = inject(TinyStrip);', 'slides = contentChildren(TinySlide);'],
    ),
    declaration('class TinyCard', 'Component', onlyContent('wd-card', 'body', 'bodyRef'), [
      'bodyRef = viewChild("body");',
    ]),
    declaration(
      'class TinyCards',
      'Component',
      [
        ...drawn(
          'wd-cards',
          '@if (cards().length) {@for (card of cards(); track $index) {<div class="wd-cards__card"><ng-container *ngTemplateOutlet="card.bodyRef()"></ng-container></div>}} @else {<ng-content></ng-content>}',
        ),
        every('cards', 'TinyCard'),
      ],
      ['cards = contentChildren(TinyCard);'],
    ),
    declaration(
      'class TinyRow',
      'Component',
      [
        ...drawn('wd-row', '<div #cell class="wd-row__cell"><ng-content></ng-content></div>'),
        'viewQueries: [{ propertyName: "cellRef", first: true, predicate: ["cell"], descendants: true, isSignal: true }]',
      ],
      ['cellRef = viewChild("cell");'],
    ),
    declaration(
      'class TinyRows',
      'Component',
      [
        ...drawn('wd-rows', '<div class="wd-rows__all">{{ rows().length }}</div>'),
        every('rows', 'TinyRow'),
      ],
      ['rows = contentChildren(TinyRow);', 'first = computed(() => this.rows()[0]?.cellRef());'],
    ),
  ],
  [
    'TinyCard',
    'TinyCards',
    'TinyPane',
    'TinyPanes',
    'TinyRow',
    'TinyRows',
    'TinySlide',
    'TinyStrip',
    'TinyTally',
    'TinyThumbs',
  ],
);

const IR = irOfPackage(PANES);

const standOf = (name: string): IrComponent['stand'] => componentIn(IR, name).stand;

/** The example at rest of the component `name`, as the back end writes it from the package. */
function atRest(name: string): CompiledExample {
  const found = componentOf(describeIr(IR, noValues), name).examples.find(
    (example) => example.title === 'At rest',
  );
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

test('a part whose content shows only where a parent draws its template stands in that parent, which names it', () => {
  // The panes map their panes to their templates in their code.
  assert.equal(standOf('TinyPane').inside, 'TinyPanes');
  assert.equal(standOf('TinyPanes').drawsTemplatesOf, 'TinyPane');
  // The thumbs draw each slide's template in their view; the slide stands in them, in the strip.
  assert.equal(standOf('TinySlide').inside, 'TinyThumbs');
  assert.deepEqual(standOf('TinySlide').around, ['TinyStrip']);
  assert.equal(standOf('TinyThumbs').drawsTemplatesOf, 'TinySlide');
  // One that only counts the parts it finds draws none of their templates.
  assert.equal(Object.hasOwn(standOf('TinyTally'), 'drawsTemplatesOf'), false);
});

// Failed while every content query the view reads held a fixed empty list: the parent's view took
// the branch of no parts and drew their text, not their templates.
test('a content query the view of a parent that draws its parts templates reads is answered by its class; another stays empty', () => {
  assert.equal(standOf('TinyCards').drawsTemplatesOf, 'TinyCard');
  const { files } = describeIr(IR, noValues);
  for (const [parent, member] of [
    ['TinyThumbs', 'slides'],
    ['TinyCards', 'cards'],
  ] as const) {
    assert.ok(componentIn(IR, parent).carried?.members.includes(member), `${parent} ${member}`);
    const view = files.find((file) => file.path === `components/${parent}.tsx`);
    assert.match(view?.text ?? '', /useCarried\(/, `${parent} makes its class`);
  }
  // A parent that only counts the parts it finds keeps the empty list.
  assert.equal(componentIn(IR, 'TinyRows').carried?.members.includes('rows') ?? false, false);
});

// Failed while the directive on the parent's element that takes the part opened it: the part drew its
// template only once opened, and the parent drew nothing of it.
test("a part whose template a parent draws by a getter of the part's class is opened by no directive that takes it", () => {
  const leaves = irOfPackage(LEAVES);
  const leaf = componentIn(leaves, 'TinyLeaf');
  assert.equal(leaf.stand.trigger, null);
  assert.deepEqual(leaf.props, []);
  assert.equal(leaf.stand.inside, 'TinyLeaves');
  assert.equal(componentIn(leaves, 'TinyLeaves').stand.drawsTemplatesOf, 'TinyLeaf');
});

/**
 * A remark that draws, for each reply its content holds, what the reply's class built around its
 * template as it started; a board that does so with its notes, each of which may also be held by it.
 */
const REMARKS = packageOf(
  '@tiny/remarks',
  [
    "import * as i0 from '@tiny/core';",
    "import { Portal, inject, InjectionToken } from '@tiny/core';",
    "const TINY_BOARD = new InjectionToken('TINY_BOARD');",
    ...Object.entries({
      Reply: [],
      Note: ['board = inject(TINY_BOARD, { optional: true });'],
    }).map(([name, fields]) =>
      declaration(
        `class Tiny${name}`,
        'Component',
        [
          ...drawn(
            `wd-${name.toLowerCase()}`,
            '<ng-template #body><ng-content></ng-content></ng-template>',
          ),
          'viewQueries: [{ propertyName: "body", first: true, predicate: ["body"], descendants: true, static: true }]',
        ],
        [
          ...fields,
          'body;',
          'portal = null;',
          'get content() {',
          '  return this.portal;',
          '}',
          'ngOnInit() {',
          '  this.portal = new Portal(this.body);',
          '}',
        ],
      ),
    ),
    declaration(
      'class TinyRemark',
      'Component',
      [
        ...drawn(
          'wd-remark',
          '@for (reply of replies; track reply) {<li><ng-container *ngTemplateOutlet="reply.content"></ng-container></li>}<ng-content></ng-content>',
        ),
        'queries: [{ propertyName: "replies", predicate: TinyReply }]',
      ],
      ['replies;'],
    ),
    declaration(
      'class TinyBoard',
      'Component',
      [
        ...drawn(
          'wd-board',
          '@for (note of notes; track note) {<li><ng-container *ngTemplateOutlet="note.content"></ng-container></li>}<ng-content></ng-content>',
        ),
        'providers: [{ provide: TINY_BOARD, useExisting: TinyBoard }]',
        'queries: [{ propertyName: "notes", predicate: TinyNote }]',
      ],
      ['notes;'],
    ),
  ],
  ['TinyBoard', 'TinyNote', 'TinyRemark', 'TinyReply'],
);

test("a part whose parent draws what the part's class made of its template stands in that parent", () => {
  const ir = irOfPackage(REMARKS);
  // Failed while only the template itself was looked for: the reply stood alone, where it draws
  // nothing, and the remark was given none.
  assert.equal(componentIn(ir, 'TinyReply').stand.inside, 'TinyRemark');
  assert.equal(componentIn(ir, 'TinyRemark').stand.drawsTemplatesOf, 'TinyReply');
  // One a part may hold keeps its own stand, and stands there when alone it draws nothing.
  assert.equal(componentIn(ir, 'TinyNote').stand.inside, null);
  assert.equal(componentIn(ir, 'TinyNote').stand.holder, 'TinyBoard');
});

test("the member a part's view query keeps its own view's template in is named for the class runtime", () => {
  assert.equal(componentIn(IR, 'TinyPane').viewTemplate, 'bodyTemplate');
  assert.equal(componentIn(IR, 'TinySlide').viewTemplate, 'templateRef');
  // A name on an element marks that element, not a template of the view.
  assert.equal(Object.hasOwn(componentIn(IR, 'TinyRow'), 'viewTemplate'), false);
});

test('a template kept by a name on an element is no template of the content: its part stands alone', () => {
  assert.equal(standOf('TinyRow').inside, null);
  assert.equal(Object.hasOwn(standOf('TinyRows'), 'drawsTemplatesOf'), false);
});

test('the parent is given three of the part, each with its text, in the run and in the copy', () => {
  for (const [parent, tag, words] of [
    ['TinyPanes', 'wd-pane', 'Tiny pane'],
    ['TinyThumbs', 'wd-slide', 'Tiny slide'],
  ] as const) {
    const example = atRest(parent);
    const given = [1, 2, 3].map((at) => `<${tag}>${words} ${at}</${tag}>`).join('');
    assert.ok(example.mount.markup.includes(given), example.mount.markup);
    const parts = [1, 2, 3].map((at) => `${words} ${at}`);
    for (const text of parts) assert.ok(example.code.includes(text), example.code);
  }
});

test("the part's own example stands in the parent that draws its template, and in what that parent stands in", () => {
  assert.match(
    atRest('TinyPane').mount.markup,
    /^<wd-panes\b[^>]*><wd-pane\b[^>]*data-kv-scope="TinyPane"[^>]*>Tiny pane<\/wd-pane><\/wd-panes>$/,
  );
  assert.match(
    atRest('TinySlide').mount.markup,
    /^<wd-strip\b[^>]*><wd-thumbs\b[^>]*><wd-slide\b[^>]*data-kv-scope="TinySlide"[^>]*>Tiny slide<\/wd-slide><\/wd-thumbs><\/wd-strip>$/,
  );
});
