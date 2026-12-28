// A template a component declares in its own template and draws through an outlet with a context:
// the copy draws it in place, as the framework does, each of its `let-` names reading the value
// the context gives under that key (a shorthand key reads the name it spells), and a name the
// context does not give reading nothing. A template drawn so may draw another the same way; one
// that draws itself is a function of its context, called again by each outlet of it, so it is drawn
// to any depth the data has. The outlet may be written on the container's own line, and an object
// written in the context is read by its keys, as is the object a member that only returns one gives
// (a method's parameters standing for the call's arguments). The last test needs Chrome, Edge or
// Chromium and skips when none starts. The package is invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, drawLive, stopDrawing } from '../../helpers/parity.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

let session: BrowserSession | undefined;
after(async () => {
  await session?.close();
  await stopDrawing();
});

/** The browser, once; undefined (the test skipped) when this machine has none. */
async function opened(t: TestContext): Promise<BrowserSession | undefined> {
  try {
    session ??= await browser.open();
    return session;
  } catch (error) {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') {
      t.skip(NO_BROWSER);
      return undefined;
    }
    throw error;
  }
}

/** A signal input `name` as its declaration writes it. */
const signal = (name: string): string =>
  `${name}: { classPropertyName: "${name}", publicName: "${name}", isSignal: true, isRequired: false, transformFunction: null }`;

/**
 * A list that draws its heading and each row through templates of its own, given their values by
 * a context; a menu whose one template draws a list of rows, each through another template; a
 * tree whose template draws itself for each child; a nest whose template draws a list of entries,
 * and itself one level deeper for an entry's own entries.
 */
const LISTS = packageOf(
  '@tiny/lists',
  [
    declaration(
      'class TinyList',
      'Component',
      [
        ...drawn(
          'wd-list',
          [
            '<ng-template #head let-text="text" let-note="note"><h3 class="wd-list__head">{{ text }}<small>{{ note }}</small></h3></ng-template>',
            '<ng-template #line let-entry="entry"><b class="wd-list__line">{{ entry }}</b></ng-template>',
            '<ng-container [ngTemplateOutlet]="head" [ngTemplateOutletContext]="{ text: title }" />',
            '@for (row of rows; track row) {<ng-container [ngTemplateOutlet]="line" [ngTemplateOutletContext]="{ entry: row }" />}',
          ].join(''),
        ),
        'inputs: { rows: "rows", title: "title" }',
        'host: { classAttribute: "wd-list" }',
      ],
      ['rows = [];', "title = '';"],
    ),
    declaration(
      'class TinyMenu',
      'Component',
      [
        ...drawn(
          'wd-menu',
          [
            '<ng-template #item let-row="row"><li class="wd-menu__item">{{ row }}</li></ng-template>',
            '<ng-template #all let-rows="rows"><ul class="wd-menu__all">@for (row of rows; track row) {<ng-container [ngTemplateOutlet]="item" [ngTemplateOutletContext]="{ row }" />}</ul></ng-template>',
            '<ng-container [ngTemplateOutlet]="all" [ngTemplateOutletContext]="{ rows }" />',
          ].join(''),
        ),
        'inputs: { rows: "rows" }',
        'host: { classAttribute: "wd-menu" }',
      ],
      ['rows = [];'],
    ),
    declaration(
      'class TinyTree',
      'Component',
      [
        ...drawn(
          'wd-tree',
          [
            '<ng-template #branch let-node="node"><i class="wd-tree__node">{{ node.name }}</i>@for (child of node.children; track child) {<ng-container [ngTemplateOutlet]="branch" [ngTemplateOutletContext]="{ node: child }" />}</ng-template>',
            '<ng-container [ngTemplateOutlet]="branch" [ngTemplateOutletContext]="{ node: root }" />',
          ].join(''),
        ),
        'inputs: { root: "root" }',
        'host: { classAttribute: "wd-tree" }',
      ],
      ['root = null;'],
    ),
    // A nest whose template draws itself, its context written on the container's own line, given
    // a depth one more than its own.
    declaration(
      'class TinyNest',
      'Component',
      [
        ...drawn(
          'wd-nest',
          [
            '<ng-template #level let-entries let-depth="depth">@for (entry of entries; track entry) {<li class="wd-nest__entry" [attr.data-depth]="depth">{{ entry.label }}@if (entry.items?.length) {<ul><ng-container *ngTemplateOutlet="level; context: { $implicit: entry.items, depth: depth + 1 }"></ng-container></ul>}</li>}</ng-template>',
            '<ul class="wd-nest__top"><ng-container *ngTemplateOutlet="level; context: { $implicit: rows(), depth: 0 }"></ng-container></ul>',
          ].join(''),
        ),
        `inputs: { ${signal('rows')} }`,
        'host: { classAttribute: "wd-nest" }',
      ],
      ['rows = input();'],
    ),
    // A board whose outlet is written on the container's own line (`*ngTemplateOutlet="…; context:
    // …"`), its context holding an object written in place.
    declaration(
      'class TinyBoard',
      'Component',
      [
        ...drawn(
          'wd-board',
          [
            '<ng-template #sheet let-entries let-shape="shape"><ol class="wd-board__sheet" [attr.data-kind]="shape.kind">@for (entry of entries; track entry) {<li>{{ entry }}</li>}</ol></ng-template>',
            '<ng-container *ngTemplateOutlet="sheet; context: { $implicit: rows, shape: { kind } }"></ng-container>',
          ].join(''),
        ),
        'inputs: { rows: "rows", kind: "kind" }',
        'host: { classAttribute: "wd-board" }',
      ],
      ['rows = [];', "kind = '';"],
    ),
    // A roster whose context is a call of a method that only returns an object, over several lines,
    // its parameters standing for the call's arguments.
    declaration(
      'class TinyRoster',
      'Component',
      [
        ...drawn(
          'wd-roster',
          [
            '<ng-template #sheet let-entries let-mode="mode"><ol class="wd-roster__rows" [attr.data-kind]="mode">@for (entry of entries; track entry) {<li>{{ entry }}</li>}</ol></ng-template>',
            '<ng-container *ngTemplateOutlet="sheet; context: rowsOf(rows, kind)"></ng-container>',
          ].join(''),
        ),
        'inputs: { rows: "rows", kind: "kind" }',
        'host: { classAttribute: "wd-roster" }',
      ],
      [
        'rows = [];',
        "kind = '';",
        'rowsOf(list, mode) {\n    return {\n      $implicit: list,\n      mode\n    };\n  }',
      ],
    ),
    // A stack whose context is a field the class computes as an object; a key no `let-` name reads
    // reads an open member.
    declaration(
      'class TinyStack',
      'Component',
      [
        ...drawn(
          'wd-stack',
          [
            '<ng-template #pile let-entries let-size="size"><ul class="wd-stack__pile" [attr.data-size]="size">@for (entry of entries; track entry) {<li>{{ entry }}</li>}</ul></ng-template>',
            '<ng-container [ngTemplateOutlet]="pile" [ngTemplateOutletContext]="ctx()" />',
          ].join(''),
        ),
        `inputs: { ${['rows', 'size'].map(signal).join(', ')} }`,
        'host: { classAttribute: "wd-stack" }',
      ],
      [
        'rows = input([]);',
        "size = input('');",
        'ctx = computed(() => ({\n    $implicit: this.rows(),\n    size: this.size(),\n    extra: this._extra\n  }), ...ngDevMode ? [{ debugName: "ctx" }] : []);',
      ],
    ),
    // Dots whose outlets draw what the user gives, or else a template of the dots' own.
    declaration(
      'class TinyDots',
      'Component',
      [
        ...drawn(
          'wd-dots',
          [
            '<ng-template #dot let-at><i class="wd-dots__dot">{{ at }}</i></ng-template>',
            '<ng-template #line><b class="wd-dots__line"></b></ng-template>',
            '@for (row of rows; track row) {<ng-template [ngTemplateOutlet]="mark || dot" [ngTemplateOutletContext]="{ $implicit: row }" />}',
            '<ng-template [ngTemplateOutlet]="foot || line" />',
          ].join(''),
        ),
        'inputs: { rows: "rows", mark: "mark", foot: "foot" }',
        'host: { classAttribute: "wd-dots" }',
      ],
      ['rows = [];', 'mark = null;', 'foot = null;'],
    ),
    // A pair whose context is a call of a method of two statements: not read.
    declaration(
      'class TinyPair',
      'Component',
      [
        ...drawn(
          'wd-pair',
          [
            '<ng-template #both let-entries><b class="wd-pair__both">{{ entries }}</b></ng-template>',
            '<ng-container *ngTemplateOutlet="both; context: pairOf(rows)"></ng-container>',
          ].join(''),
        ),
        'inputs: { rows: "rows" }',
        'host: { classAttribute: "wd-pair" }',
      ],
      [
        'rows = [];',
        'pairOf(list) {\n    const first = list[0];\n    return { $implicit: first };\n  }',
      ],
    ),
  ],
  [
    'TinyBoard',
    'TinyDots',
    'TinyList',
    'TinyMenu',
    'TinyNest',
    'TinyPair',
    'TinyRoster',
    'TinyStack',
    'TinyTree',
  ],
);

const IR = irOfPackage(LISTS);
const COMPILED = describeIr(IR, noValues);

/** The copy of `name` drawn from `code`, which uses only that component. */
async function copyOf(name: string, code: string): Promise<string> {
  const [first] = componentOf(COMPILED, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawCopy(COMPILED, name, { ...first, code, imports: [name] });
}

test("a template drawn by an outlet with a context is drawn in place, its `let-` names reading the context's values", async () => {
  const copy = await copyOf('TinyList', '<TinyList title="Fruit" rows={["Apple", "Pear"]} />');
  assert.match(
    copy,
    /<h3 class="wd-list__head">Fruit<small><\/small><\/h3><b class="wd-list__line">Apple<\/b><b class="wd-list__line">Pear<\/b>/,
    copy,
  );
});

test('a template drawn with a context draws another the same way, a shorthand key reading the name it spells', async () => {
  const copy = await copyOf('TinyMenu', '<TinyMenu rows={["Apple", "Pear", "Plum"]} />');
  assert.match(
    copy,
    /<ul class="wd-menu__all"><li class="wd-menu__item">Apple<\/li><li class="wd-menu__item">Pear<\/li><li class="wd-menu__item">Plum<\/li><\/ul>/,
    copy,
  );
});

test('a template that draws itself through an outlet with a context draws each child again, to any depth', async () => {
  const twig = '{ name: "Twig", children: [] }';
  const root = `{ name: "Top", children: [{ name: "Leaf", children: [${twig}] }] }`;
  const copy = await copyOf('TinyTree', `<TinyTree root={${root}} />`);
  // Failed while such a template was drawn in place once: the copy drew only the top node.
  assert.match(
    copy,
    /<i class="wd-tree__node">Top<\/i><i class="wd-tree__node">Leaf<\/i><i class="wd-tree__node">Twig<\/i>/,
    copy,
  );
});

/** Entries three levels deep, as the nest's example gives them. */
const DEEP =
  '<TinyNest rows={[{ label: "One", items: [{ label: "Two", items: [{ label: "Three" }] }] }]} />';

/** Each level of `DEEP` as the nest draws it, its depth on its entry. */
const LEVELS =
  /<ul class="wd-nest__top"><li class="wd-nest__entry" data-depth="0">One<ul><li class="wd-nest__entry" data-depth="1">Two<ul><li class="wd-nest__entry" data-depth="2">Three<\/li><\/ul><\/li><\/ul><\/li><\/ul>/;

test("a template that draws itself on its own line reads each level's context, with nothing open", async () => {
  // Failed while the outlet inside it was not read: it stood open, and the second level was lost.
  assert.deepEqual(componentIn(IR, 'TinyNest').open, []);
  const copy = await copyOf('TinyNest', DEEP);
  assert.match(copy, LEVELS, copy);
});

test('a list a template that draws itself iterates, holding nothing at rest, is given three items', () => {
  const [first] = componentOf(COMPILED, 'TinyNest').examples;
  assert.ok(first !== undefined, 'an example');
  assert.match(first.code, /Tiny nest 3/, first.code);
});

test('a template that draws itself is drawn to every level of its data in a real page', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const [first] = componentOf(COMPILED, 'TinyNest').examples;
  assert.ok(first, 'TinyNest has an example');
  const live = await drawLive(page, COMPILED, 'TinyNest', {
    ...first,
    code: DEEP,
    imports: ['TinyNest'],
  });
  assert.match(live, LEVELS, live);
});

test("an outlet with a context written on the container's own line draws its template in place too", async () => {
  const copy = await copyOf('TinyBoard', '<TinyBoard kind="flat" rows={["Apple", "Pear"]} />');
  // Failed while only the bound form was read: the copy drew `null` where the list stands.
  assert.match(copy, /<ol class="wd-board__sheet"[^>]*><li>Apple<\/li><li>Pear<\/li><\/ol>/, copy);
});

test('a `let-` name given an object written in the context reads each of its values by its key', async () => {
  const copy = await copyOf('TinyBoard', '<TinyBoard kind="flat" rows={[]} />');
  // Failed while an object written in a context was not read: its member read nothing.
  assert.match(copy, /<ol class="wd-board__sheet" data-kind="flat"><\/ol>/, copy);
});

test("a context that calls a method that only returns an object reads that object's keys, each parameter the call's argument", async () => {
  // Failed while a context was read only when written as an object: the outlet stayed open.
  assert.deepEqual(componentIn(IR, 'TinyRoster').open, []);
  const copy = await copyOf('TinyRoster', '<TinyRoster kind="flat" rows={["Apple", "Pear"]} />');
  assert.match(
    copy,
    /<ol class="wd-roster__rows" data-kind="flat"><li>Apple<\/li><li>Pear<\/li><\/ol>/,
    copy,
  );
});

test('a context that reads a field the class computes as an object reads its keys, and a key no `let-` name reads is never read', async () => {
  // Failed while a computed field was no member that only returns: the outlet stayed open.
  assert.deepEqual(componentIn(IR, 'TinyStack').open, []);
  const copy = await copyOf('TinyStack', '<TinyStack size="big" rows={["Apple", "Pear"]} />');
  assert.match(
    copy,
    /<ul class="wd-stack__pile" data-size="big"><li>Apple<\/li><li>Pear<\/li><\/ul>/,
    copy,
  );
});

test("an outlet of a value or else the template's own part draws that part while the value is empty, with its context when it has one", async () => {
  // Failed while such an outlet was read as a member of the class: it stood open, drawing nothing.
  assert.deepEqual(componentIn(IR, 'TinyDots').open, []);
  const copy = await copyOf('TinyDots', '<TinyDots rows={["Apple", "Pear"]} />');
  assert.match(
    copy,
    /<i class="wd-dots__dot">Apple<\/i><i class="wd-dots__dot">Pear<\/i><b class="wd-dots__line"><\/b>/,
    copy,
  );
  const given = await copyOf('TinyDots', '<TinyDots mark="Mark" foot="Foot" rows={["Apple"]} />');
  assert.match(given, /MarkFoot/, given);
  assert.doesNotMatch(given, /wd-dots__/, given);
});

test('a context that calls a method of more than one statement stays open', () => {
  assert.ok(componentIn(IR, 'TinyPair').open.length > 0);
});
