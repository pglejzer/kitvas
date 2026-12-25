// The Angular front end's reading of three template forms: an outlet with a context whose template
// is a value the class is given is that value where the outlet stands; a container of a column's
// definition that holds only the templates of its cells draws nothing where it stands, each cell
// kept as a part nothing draws by name; and a
// template a base package's directive hands to a portal is kept as shown elsewhere, its bindings and
// listeners that directive's. A
// template a directive makes its view of in place is drawn there by that directive. And the classes an element takes
// as it enters and as it leaves, bound, written plain or given by a handler, on an element and on the
// host, are its motion, never left open; the older animation form still is. The packages are
// invented (`fixtures/template-forms.ts`, and inline ones).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent, IrNode } from '../../../../src/compile/domain/ir.ts';
import { childLists, stateOf } from '../../../../src/compile/domain/ir-walk.ts';
import { FORMS_IR } from '../../fixtures/template-forms.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';

/** Every node of a list, at any depth. */
const everyNode = (list: IrNode[]): IrNode[] =>
  list.flatMap((node) => [node, ...childLists(node).flatMap(everyNode)]);

test('an outlet with a context whose template is a value the class is given is that value, read where it stands', () => {
  const head = componentIn(FORMS_IR, 'TinyStepHead');
  const nodes = everyNode(head.template);
  assert.deepEqual(
    nodes.filter((node) => node.kind === 'unknown'),
    [],
  );
  const outlets = nodes.flatMap((node) => (node.kind === 'outlet' ? [node.expr.kind] : []));
  // An input map read by a key, and a field of an input, whichever input the template binds first.
  assert.deepEqual(outlets, ['index', 'member']);
});

// Failed while the container's templates were dropped: the view held nothing of the cells, so a
// copy that stands for the column had none to draw in the rows.
test("a container of a column's definition holding only its cells' templates draws nothing where it stands, and keeps each cell as a part named by its definition's attribute", () => {
  const column = componentIn(FORMS_IR, 'TinyTextColumn');
  assert.deepEqual(
    column.template.map((node) => (node.kind === 'fragment' ? node.name : node.kind)),
    ['wdHeadCellDef', 'wdCellDef'],
  );
  const nodes = everyNode(column.template);
  // Nothing draws a part by name, and each holds its cell as the template wrote it.
  assert.deepEqual(
    nodes.filter((node) => node.kind === 'draw' || node.kind === 'unknown'),
    [],
  );
  assert.deepEqual(
    nodes.flatMap((node) => (node.kind === 'element' ? [node.tag] : [])),
    ['th', 'td'],
  );
  assert.notEqual(stateOf(column), 'not-compiled');
});

test('a template a directive hands to a portal is kept as shown elsewhere, and leaves no look open', () => {
  const pick = componentIn(FORMS_IR, 'TinyPick');
  assert.deepEqual(
    everyNode(pick.template).filter((node) => node.kind === 'unknown'),
    [],
  );
  // Failed while the template was read as nothing: the copy had no panel to show.
  assert.deepEqual(
    pick.template.map((node) =>
      node.kind === 'views' ? node.elsewhere?.listeners.length : node.kind,
    ),
    ['element', 1],
  );
  assert.equal(stateOf(pick), 'behaviour');
});

test('a template a directive of a base makes its view of in place is drawn there by that directive', () => {
  const [only] = componentIn(FORMS_IR, 'TinyShown').template;
  // Failed while such a template was not read: the node was unknown.
  assert.equal(only?.kind === 'views' ? only.directive : only?.kind, 'TinyShowWhen');
});

test('a template bound to an input no source declares is not read as drawn somewhere else', () => {
  const [only] = componentIn(FORMS_IR, 'TinyGuess').template;
  assert.equal(only?.kind, 'unknown');
});

/** `TinyPane`, drawn as `wd-pane` by `template`, with the declaration's `fields` beside. */
const paneOf = (template: string, fields: string[] = []): IrComponent =>
  componentIn(
    irOfPackage(
      packageOf(
        'wd-motion',
        [
          declaration(
            'class TinyPane',
            'Component',
            [...drawn('wd-pane', template), ...fields],
            ['inClass = "wd-in";', 'outClass = "wd-out";', 'shown(event) {}', 'gone(event) {}'],
          ),
        ],
        ['TinyPane'],
      ),
    ),
    'TinyPane',
  );

/** The template's `div`, which each pane draws once. */
function divOf(pane: IrComponent): Extract<IrNode, { kind: 'element' }> {
  const found = everyNode(pane.template).find(
    (node) => node.kind === 'element' && node.tag === 'div',
  );
  assert.ok(found?.kind === 'element', 'the pane draws a div');
  return found;
}

/** The open entries of an entering or leaving binding: none is left. */
const motionOpen = (pane: IrComponent): string[] =>
  pane.open.flatMap((entry) => (entry.name.includes('animate') ? [entry.name] : []));

// Failed while a binding of entering or leaving was an open property, which kept the pane from done.
test('the classes an element takes as it enters and as it leaves are its motion, not open', () => {
  const pane = paneOf(
    '<div [animate.enter]="inClass" [animate.leave]="outClass"><span>x</span></div>',
  );
  assert.deepEqual(motionOpen(pane), []);
  const div = divOf(pane);
  assert.ok(div.motion?.enter !== undefined, 'the entering classes');
  assert.ok(div.motion?.leave !== undefined, 'the leaving classes');
  assert.deepEqual(
    div.bound.filter((one) => one.name.includes('animate')),
    [],
  );
});

test("the host's entering classes and the handlers of entering and leaving are motion, not open", () => {
  const pane = paneOf('<div (animate.enter)="shown($event)"><span>x</span></div>', [
    'host: { properties: { "animate.enter": "inClass" }, listeners: { "animate.leave": "gone($event)" } }',
  ]);
  assert.deepEqual(motionOpen(pane), []);
  assert.ok(pane.host.motion?.enter !== undefined, "the host's entering classes");
  assert.ok(pane.host.motion?.onLeave !== undefined, "the host's handler of leaving");
  assert.deepEqual(
    pane.host.listeners.filter((one) => one.event.includes('animate')),
    [],
  );
  const div = divOf(pane);
  assert.ok(div.motion?.onEnter !== undefined, "the div's handler of entering");
  assert.deepEqual(
    div.listeners.filter((one) => one.event.includes('animate')),
    [],
  );
});

test('entering classes written plain are the motion of their element, not an attribute', () => {
  const div = divOf(paneOf('<div animate.enter="wd-in wd-soft"><span>x</span></div>'));
  assert.deepEqual(div.motion?.enter, { kind: 'literal', value: 'wd-in wd-soft' });
  assert.equal(div.attributes['animate.enter'], undefined);
});

test('the older animation form is still left open', () => {
  const pane = paneOf('<div [@fade]="inClass"><span>x</span></div>');
  assert.ok(
    pane.open.some((entry) => entry.name.includes('fade')),
    pane.open.map((entry) => entry.name).join(', '),
  );
});
