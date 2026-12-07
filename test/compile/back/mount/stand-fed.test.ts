// What the copy of a parent that draws a part for each item of a list is given: the list the run's
// mount feeds it, the texts of the parts it holds, and what its class starts with, in its own
// example and where another example stands in it. A container that draws rows holds them written
// out, and is given no list.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  element,
  input,
  irOf,
  noValues,
  slot,
} from '../../fixtures/ir.ts';
import { TABLE, TABLE_PACKAGE } from '../../fixtures/ir-rows.ts';

/** The component with more of its stand, as the front end reads it from the package's source. */
const standing = (made: IrComponent, more: Record<string, unknown>): IrComponent => ({
  ...made,
  stand: Object.assign({ ...made.stand }, more),
});

/** A component of its own tag that takes content. */
const holding = (name: string, tag: string): IrComponent =>
  component(name, {
    selector: tag,
    host: { tags: [tag], classes: [tag] },
    slots: CHILDREN,
    template: [element('div', `${tag}__body`, [slot()])],
  });

/**
 * A tree that draws a node for each of its items from a definition, where its outlet stands, and
 * throws as it starts with no way to read levels; the node, and a label that stands in the node.
 */
const TREE = standing(
  component('Tree', {
    selector: 'wd-tree',
    host: { tags: ['wd-tree'], classes: ['wd-tree'] },
    props: [input('levelOf', 'unknown'), input('items', 'unknown')],
    slots: [{ name: null, select: null, outlet: true }],
    template: [slot()],
  }),
  {
    defines: { definition: 'TreeNodeDef', part: 'TreeNode', data: 'items' },
    starts: { levelOf: '() => 1' },
  },
);
const TREE_NODE_DEF = component('TreeNodeDef', {
  selector: '[wdTreeNodeDef]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: [] },
});
const TREE_NODE = standing(holding('TreeNode', 'wd-tree-node'), { within: 'Tree' });
const TREE_LABEL = standing(holding('TreeLabel', 'wd-tree-label'), { inside: 'TreeNode' });

const PACKAGE = [TREE, TREE_NODE_DEF, TREE_NODE, TREE_LABEL];

/** What the tree is fed in a copy: the list of its nodes' texts, then what it starts with. */
const FED = 'items={["Tree node 1","Tree node 2","Tree node 3"]} levelOf={() => 1}';

/** The run held the label whole: it drew the tree around it. */
const held = (name: string, index: number): Drawn | undefined =>
  name === 'TreeLabel' && index === 0
    ? { html: '<wd-tree><wd-tree-node></wd-tree-node></wd-tree>', values: {}, whole: true }
    : undefined;

const atRest = (name: string) => {
  const described = describeIr(irOf(PACKAGE), noValues, held);
  const found = componentOf(described, name).examples.find((one) => one.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
};

// Failed while the copy of the parent was given no list: its class had nothing to count its parts
// by, so each part stood as the only one of its set and none could take the focus.
test('the copy of a parent that draws a part for each item of a list is given the list and what it starts with, as the run feeds it', () => {
  const nodes = [1, 2, 3].map((at) => `<TreeNode>Tree node ${at}</TreeNode>`).join('');
  assert.equal(atRest('Tree').code, `<Tree ${FED}>${nodes}</Tree>`);
});

// Failed the same way: the parent the example stood in was given what it starts with, never its list.
test('a part held whole in such a parent stands in it once for each item, the parent given the same list', () => {
  const label = atRest('TreeLabel');
  const node = '<TreeNode><TreeLabel>Tree label</TreeLabel></TreeNode>';
  assert.equal(label.code, `<Tree ${FED}>${node.repeat(3)}</Tree>`);
  assert.deepEqual(label.imports, ['TreeLabel', 'TreeNode', 'Tree']);
});

/** The run held the node whole: the tree, with a node for each item. */
const nodeHeld = (name: string, index: number): Drawn | undefined =>
  name === 'TreeNode' && index === 0
    ? { html: '<wd-tree><wd-tree-node></wd-tree-node></wd-tree>', values: {}, whole: true }
    : undefined;

// Failed while the part a definition draws stood as its parent's example with no root marked: the
// run read it alone, holding what the parent's code wrote on it (its place in the set, the focus),
// and its copy, alone, held none of that.
test('a part its parent draws from a definition stands in that parent, its root marked, and its copy held whole stands in the parent once for each item', () => {
  const described = describeIr(irOf(PACKAGE), noValues, nodeHeld);
  const node = componentOf(described, 'TreeNode').examples.find((one) => one.title === 'At rest');
  assert.ok(node, 'TreeNode has an example at rest');
  assert.equal(
    node.mount.markup,
    `<wd-tree [items]="['Tree node 1', 'Tree node 2', 'Tree node 3']" [levelOf]="() => 1"><ng-template wdTreeNodeDef let-kvItem><wd-tree-node data-kv-scope="TreeNode">Tree node 1</wd-tree-node></ng-template></wd-tree>`,
  );
  assert.deepEqual(
    node.mount.imports.map(({ name }) => name),
    ['TreeNode', 'TreeNodeDef', 'Tree'],
  );
  assert.equal(node.code, `<Tree ${FED}>${'<TreeNode>Tree node 1</TreeNode>'.repeat(3)}</Tree>`);
  assert.deepEqual(node.imports, ['TreeNode', 'Tree']);
});

test('the same part the run drew alone keeps its copy alone', () => {
  assert.equal(atRest('TreeNode').code, '<TreeNode>Tree node 1</TreeNode>');
});

test('a part of a container that draws rows stands as the example of that container, with no root marked', () => {
  const described = describeIr(irOf(TABLE_PACKAGE), noValues);
  const [cell] = componentOf(described, 'Cell').examples;
  assert.ok(cell, 'Cell has an example');
  assert.doesNotMatch(cell.mount.markup, /data-kv-scope="Cell"/);
});

test('a container that draws rows holds them written out: its copy is given no list', () => {
  const described = describeIr(irOf(TABLE_PACKAGE), noValues);
  const data = TABLE.stand.defines?.data ?? '';
  assert.notEqual(data, '');
  for (const { code } of componentOf(described, 'Table').examples)
    assert.equal(code.includes(` ${data}=`), false, code);
});
