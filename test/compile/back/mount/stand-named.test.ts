// Where the run stands an example in a part that draws nothing its element holds but the templates
// it asks for by name: on a template of that name. One that takes what another part gives too stands
// in that one as well, outside. The services an application gives, which the classes of the markup
// take, go with the mount, each once. The components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type CompiledMount, mountOf } from '../../../../src/compile/domain/back/mount.ts';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { CHILDREN, component, ENTRY, element, slot } from '../../fixtures/ir.ts';

/** A directive with no tag of its own, opened by its attribute, with `more` of its stand. */
const onAttribute = (
  name: string,
  attribute: string,
  more: Partial<IrComponent['stand']>,
): IrComponent =>
  component(name, {
    selector: `[${attribute}]`,
    origin: { file: 'dist/widgets.mjs', kind: 'directive' },
    host: { tags: [] },
    stand: { from: ENTRY, opens: [`<div ${attribute}`], gives: {}, inside: null, ...more },
  });

/** A grid that takes no content and draws the template named `head` of what it holds. */
const GRID_SHAPE = component('Grid', {
  selector: 'wd-grid',
  host: { tags: ['wd-grid'], classes: ['wd-grid'] },
  template: [element('table', 'wd-grid__table')],
});
const GRID: IrComponent = { ...GRID_SHAPE, stand: { ...GRID_SHAPE.stand, named: 'head' } };
/** A mark that takes the grid, a row that takes nothing, and a button that takes both. */
const SORT_MARK = onAttribute('SortMark', 'wdSortMark', { inside: 'Grid' });
const EDIT_ROW = onAttribute('EditRow', 'wdEditRow', {});
const EDIT_START = onAttribute('EditStart', 'wdEditStart', { inside: 'Grid', around: ['EditRow'] });

const NOTICES = { name: 'Notices', from: `${ENTRY}/notices` };
/** A toast that takes a service an application gives, and a part that stands in it. */
const TOAST_SHAPE = component('Toast', {
  selector: 'wd-toast',
  host: { tags: ['wd-toast'], classes: ['wd-toast'] },
  slots: CHILDREN,
  template: [slot()],
});
const TOAST: IrComponent = {
  ...TOAST_SHAPE,
  stand: { ...TOAST_SHAPE.stand, provides: [NOTICES] },
};
const TOAST_LINE = onAttribute('ToastLine', 'wdToastLine', {
  inside: 'Toast',
  provides: [NOTICES],
});

const ALL = new Map(
  [GRID, SORT_MARK, EDIT_ROW, EDIT_START, TOAST, TOAST_LINE].map((one): [string, IrComponent] => [
    one.name,
    one,
  ]),
);

/** The mount of `one` at rest, holding `text`. */
const atRest = (one: IrComponent, text: string): CompiledMount =>
  mountOf(one, { tag: null, values: {}, text }, ALL);

const from = (...names: string[]): { name: string; from: string }[] =>
  names.map((name) => ({ name, from: ENTRY }));

test('a part in one that draws only the templates it asks for by name stands on a template of that name', () => {
  const mark = atRest(SORT_MARK, 'Sort mark');
  // Failed while the mark stood as the grid's content, `<wd-grid><div wdSortMark…`: the grid takes
  // no content, so the package drew no element of it.
  assert.equal(
    mark.markup,
    '<wd-grid><ng-template #head><div wdSortMark data-kv-scope="SortMark">Sort mark</div></ng-template></wd-grid>',
  );
  assert.deepEqual(mark.imports, from('SortMark', 'Grid'));
  // The grid's own example holds no template.
  assert.equal(atRest(GRID, '').markup, '<wd-grid data-kv-scope="Grid"></wd-grid>');
});

test('a part that takes what another part gives too stands in that one as well, outside', () => {
  const start = atRest(EDIT_START, 'Edit start');
  // Failed while it stood in the grid alone: nothing gave it the row its class takes.
  assert.equal(
    start.markup,
    '<div wdEditRow><wd-grid><ng-template #head><div wdEditStart data-kv-scope="EditStart">Edit start</div></ng-template></wd-grid></div>',
  );
  assert.deepEqual(start.imports, from('EditStart', 'Grid', 'EditRow'));
});

test('the services an application gives go with the mount of each example whose classes take them, once', () => {
  // Failed while a mount named no service: the run gave none, and the package refused to start.
  assert.deepEqual(atRest(TOAST, 'Toast').provides, [NOTICES]);
  // The part and the toast it stands in take the same one.
  assert.deepEqual(atRest(TOAST_LINE, 'Toast line').provides, [NOTICES]);
  // One whose classes take none names none.
  assert.equal(Object.hasOwn(atRest(SORT_MARK, 'Sort mark'), 'provides'), false);
});
