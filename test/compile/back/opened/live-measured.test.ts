// The copy of a part its trigger opens, drawn open with no trigger to open it, in a real page: what
// the trigger's code sets on its class stands as the package's run measured it, until the class
// itself sets it; what the class set before is its own answer. Needs Chrome, Edge or Chromium and
// skips when none starts. The package, the class and their names are invented.

import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { Ir } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { ENTRY, input, noValues, prop, when } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { type Press, pressed } from '../../helpers/pressed.ts';

/** A list its trigger shows and gives its rows; it fills its own names as it starts. */
const LISTS = irOfPackage(
  packageOf(
    'wd-lists',
    [
      "import * as i0 from '@tiny/core';",
      "import { signal } from '@tiny/core';",
      declaration(
        'class TinyList',
        'Component',
        drawn(
          'wd-list',
          '<ng-template><div class="wd-list__panel" [class.wd-list--shown]="shown" [class.wd-list--marked]="marked()" (click)="turn()">@for (row of rows; track row) {<i>{{ row }}</i>}@for (name of names; track name) {<b>{{ name }}</b>}</div></ng-template>',
        ),
        [
          'shown = false;',
          'marked = signal(false);',
          'rows = [];',
          'names = [];',
          'ngOnInit() {',
          "  this.names.push('Own');",
          '}',
          'turn() {',
          '  this.shown = !this.shown;',
          '  this.marked.set(this.shown);',
          '}',
        ],
      ),
    ],
    ['TinyList'],
  ),
);

/** The same, its list one that a trigger opens. */
const OPENED: Ir = {
  ...LISTS,
  components: LISTS.components.map((one) => ({
    ...one,
    props: [...one.props, input('open', 'boolean', 'false')],
    stand: {
      from: ENTRY,
      opens: ['<wd-list'],
      gives: {},
      inside: null,
      trigger: { name: 'TinyListTrigger', input: 'list' },
    },
  })),
};

/** What the package's instance held once its trigger opened it. */
const HELD = { shown: true, marked: true, rows: ['Milk'], names: [] };

const compiled = describeIr(OPENED, noValues, (name, index) =>
  name === 'TinyList' && index === 0
    ? {
        html: '<div data-kv-scope="TinyList" class="wd-list__panel wd-list--shown wd-list--marked"><i>Milk</i></div>\n',
        values: HELD,
      }
    : undefined,
);

const shown = (t: TestContext, presses: Press[]) =>
  pressed(t, compiled, 'TinyList', '<TinyList open />', presses);

test('a part drawn open holds what its trigger set, as measured, and what its class filled', async (t) => {
  const page = await shown(t, []);
  if (page === undefined) return;
  // Failed while the class answered what no code of it had set: a closed, empty list. And while a
  // field that is a signal counted as set by the class from the start.
  assert.match(page, /class="wd-list__panel wd-list--shown wd-list--marked"/, page);
  // Failed while what was measured lay over the class: its own names were not there.
  assert.match(page, /<i>Milk<\/i><b>Own<\/b>/, page);
});

test('what its class sets later is its answer, though it is what the class was made with', async (t) => {
  const page = await shown(t, ['.wd-list__panel', '.wd-list__panel']);
  if (page === undefined) return;
  assert.match(page, /class="wd-list__panel"/, page);
});

/** A sheet given its options by the code that opens it: what it tells of them reads them. */
const SHEETS = irOfPackage(
  packageOf(
    'wd-sheets',
    [
      "import * as i0 from '@tiny/core';",
      declaration(
        'class TinySheet',
        'Component',
        drawn(
          'wd-sheet',
          '<p [class.wd-sheet--soft]="soft" (click)="turn()">{{ options.title }}{{ turns }}</p>',
        ),
        [
          'options;',
          'turns = 0;',
          'get soft() {',
          '  const own = this.options.soft;',
          '  return own ?? false;',
          '}',
          'turn() {',
          '  this.turns += 1;',
          '}',
        ],
      ),
    ],
    ['TinySheet'],
  ),
);

// Failed while the copy asked the class what it holds outside its guard: nothing was drawn.
test('what a class tells by code of what it was not given is what was measured', async (t) => {
  const sheet = describeIr(
    {
      ...SHEETS,
      components: SHEETS.components.map((one) => ({
        ...one,
        props: [...one.props, input('open', 'boolean', 'false')],
        stand: {
          from: ENTRY,
          opens: ['<wd-sheet'],
          gives: {},
          inside: null,
          trigger: { name: 'TinySheetTrigger', input: 'sheet' },
        },
      })),
    },
    noValues,
    (name, index) =>
      name === 'TinySheet' && index === 0
        ? {
            html: '<wd-sheet data-kv-scope="TinySheet"><p class="wd-sheet--soft">Hi0</p></wd-sheet>\n',
            values: { options: { title: 'Hi', soft: true }, soft: true, turns: 0 },
          }
        : undefined,
  );
  const page = await pressed(t, sheet, 'TinySheet', '<TinySheet open />', []);
  if (page === undefined) return;
  assert.match(page, /<p class="wd-sheet--soft">Hi0<\/p>/, page);
});

/** A panel its trigger opens, which says how many of its items it found; each says whose it is. */
const PANELS = irOfPackage(
  packageOf(
    'wd-panels',
    [
      "import * as i0 from '@tiny/core';",
      "import { inject } from '@tiny/core';",
      declaration('class TinyItem', 'Component', drawn('wd-item', '<b>{{ panel?.name }}</b>'), [
        'panel = inject(TinyPanel, { optional: true });',
      ]),
      declaration(
        'class TinyPanel',
        'Component',
        [
          ...drawn(
            'wd-panel',
            '<ng-template><div class="wd-panel" [attr.data-found]="found"><ng-content></ng-content></div></ng-template>',
          ),
          'queries: [{ propertyName: "items", predicate: TinyItem }]',
        ],
        [
          "name = 'Cities';",
          'found = 0;',
          'items;',
          'get all() {',
          '  return this.items;',
          '}',
          'ngAfterContentInit() {',
          '  this.count();',
          '}',
          'count() {',
          '  this.found = this.all.length;',
          '  this.items.changes.subscribe(() => undefined);',
          '}',
        ],
      ),
    ],
    ['TinyItem', 'TinyPanel'],
  ),
);

// Failed while what a copy drew open stood outside its class: a list that shows only once it has
// items stayed hidden, and an item found no list. And while the hook that counts them, by a method
// and a getter of its class, ran before they were drawn.
test('what a copy drawn open is given stands in its class, which finds it as it starts', async (t) => {
  const panel = describeIr(
    {
      ...PANELS,
      components: PANELS.components.map((one) =>
        one.name === 'TinyPanel'
          ? {
              ...one,
              props: [...one.props, input('open', 'boolean', 'false')],
              template: [when(prop('open'), one.template)],
              stand: {
                from: ENTRY,
                opens: ['<wd-panel'],
                gives: {},
                inside: null,
                trigger: { name: 'TinyPanelTrigger', input: 'panel' },
              },
            }
          : one,
      ),
    },
    noValues,
  );
  const files = [
    ...panel.files,
    {
      path: 'components/Page.tsx',
      text: [
        "import { TinyItem } from './TinyItem';",
        "import { TinyPanel } from './TinyPanel';",
        'export const Page = () => <TinyPanel open><TinyItem /><TinyItem /></TinyPanel>;',
      ].join('\n'),
    },
  ];
  const page = await pressed(t, { ...panel, files }, 'Page', '<Page />', []);
  if (page === undefined) return;
  assert.match(page, /<div [^>]*data-found="2"/, page);
  assert.match(page, /(<wd-item[^>]*><b>Cities<\/b><\/wd-item>){2}/, page);
});

/** A stack whose rows a service puts in its class: what the class counts and drops is those rows. */
const STACKS = irOfPackage(
  packageOf(
    'wd-stacks',
    [
      "import * as i0 from '@tiny/core';",
      declaration(
        'class TinyStack',
        'Component',
        drawn(
          'wd-stack',
          '@for (row of rows; track row) {<b (click)="drop()">{{ row }} of {{ count() }}</b>}',
        ),
        [
          'rows;',
          'add(row) {',
          '  this.rows = [...(this.rows ?? []), row];',
          '}',
          'count() {',
          '  const { rows } = this;',
          '  return rows === undefined ? 0 : rows.length;',
          '}',
          'drop() {',
          '  this.rows?.splice(0, 1);',
          '}',
        ],
      ),
    ],
    ['TinyStack'],
  ),
);

const stacked = describeIr(STACKS, noValues, (name, index) =>
  name === 'TinyStack' && index === 0
    ? {
        html: '<wd-stack data-kv-scope="TinyStack"><b>Milk of 2</b><b>Tea of 2</b></wd-stack>\n',
        values: { rows: ['Milk', 'Tea'], 'count()': 2 },
      }
    : undefined,
);

// Failed while only the view was handed the rows measured: its class counted none and dropped none.
test('what stands for a member its class was never given is what its class reads too', async (t) => {
  const rest = await pressed(t, stacked, 'TinyStack', '<TinyStack />', []);
  if (rest === undefined) return;
  assert.match(rest, /<b>Milk of 2<\/b><b>Tea of 2<\/b>/, rest);
  const dropped = await pressed(t, stacked, 'TinyStack', '<TinyStack />', ['b']);
  assert.match(dropped ?? '', /^(?!.*Milk).*<b>Tea of 1<\/b>/s);
});

/** A shelf that says how many of its books it found; it can make one itself, so it starts after its first drawing. */
const SHELVES = irOfPackage(
  packageOf(
    'wd-shelves',
    [
      "import * as i0 from '@tiny/core';",
      "import { createComponent } from '@tiny/core';",
      declaration('class TinyBook', 'Component', drawn('wd-book', '<b>Book</b>'), []),
      declaration(
        'class TinyShelf',
        'Component',
        [
          ...drawn('wd-shelf', '<p [attr.data-found]="books.length"><ng-content></ng-content></p>'),
          'queries: [{ propertyName: "books", predicate: TinyBook }]',
        ],
        ['books;', 'more() {', '  return createComponent(TinyBook, {});', '}'],
      ),
    ],
    ['TinyBook', 'TinyShelf'],
  ),
);

// Failed while what was measured of a list the class finds, its length alone, became that list before
// the class started: nothing was drawn.
test('a list a class finds in its content stays its own, whatever was measured of it', async (t) => {
  const shelf = describeIr(SHELVES, noValues, (name, index) =>
    name === 'TinyShelf' && index === 0
      ? {
          html: '<wd-shelf data-kv-scope="TinyShelf"><p data-found="0"></p></wd-shelf>\n',
          values: { books: { length: 0 } },
        }
      : undefined,
  );
  const files = [
    ...shelf.files,
    {
      path: 'components/Page.tsx',
      text: [
        "import { TinyBook } from './TinyBook';",
        "import { TinyShelf } from './TinyShelf';",
        'export const Page = () => <TinyShelf><TinyBook /></TinyShelf>;',
      ].join('\n'),
    },
  ];
  const page = await pressed(t, { ...shelf, files }, 'Page', '<Page />', []);
  if (page === undefined) return;
  assert.match(page, /data-found="1"/, page);
});
