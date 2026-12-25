// What a component that draws a part of the package for each item of a list its code fills is given
// so that it draws one: a list of one object, the simplest the declared type of its input takes.
// Read only: nothing of the package runs.

import type { IrComponent, IrNode } from '../../../ir.ts';
import { childLists } from '../../../ir-walk.ts';
import type { Declared } from '../read-package.ts';
import { simplest } from '../starts.ts';
import { type Declarations, lineage, memberType, parted } from '../trigger.ts';

/** A list of a named type, without the number a bundler adds to an imported name (`Row$1[]`). */
const LISTED = /^(?:readonly )?([\w$]+?)(?:\$\d+)?\[\]$/;
/** A member an object may leave out: an optional one, or any other key. */
const OPTIONAL = /^(?:readonly )?(?:[\w$]+\?|\[)/;
/** A member with a value: its name and its type. */
const MEMBER = /^(?:readonly )?([\w$]+): (.+)$/;

const drawsPart = (nodes: IrNode[]): boolean =>
  nodes.some((node) => node.kind === 'component' || childLists(node).some(drawsPart));

/** Whether a loop of `nodes` over a member of the class, no input, draws a part of the package. */
const listsParts = (nodes: IrNode[]): boolean =>
  nodes.some(
    (node) =>
      (node.kind === 'for' &&
        node.of.kind === 'read' &&
        node.of.from === 'open' &&
        drawsPart(node.children)) ||
      childLists(node).some(listsParts),
  );

/**
 * The simplest object of the interface `name`, as a script literal: each member it requires, with
 * the simplest value of its type. Null for any other type, for one that requires nothing, and when
 * a member it requires has no simplest value.
 */
function itemOf(name: string, declarations: Declarations): string | null {
  if (declarations.heads.get(name)?.kind !== 'interface') return null;
  const members = [...lineage(name, declarations)]
    .flatMap((one) => parted(declarations.written.get(one)?.text ?? '', ';'))
    .filter((one) => !OPTIONAL.test(one))
    .map((one) => {
      const [, member, type = ''] = MEMBER.exec(one) ?? [];
      const value = simplest(type);
      return value === null ? null : `${member}: ${value}`;
    });
  return members.length === 0 || members.includes(null) ? null : `{ ${members.join(', ')} }`;
}

/**
 * `component`, whose class is `declared`, with what shows a part it draws for each item of a list
 * its code fills (`stand.items`): the first input that takes a list of objects of the package's own
 * type, given one such object.
 */
export function withItems(
  component: IrComponent,
  declared: Declared,
  declarations: Declarations,
): IrComponent {
  if (!listsParts(component.template)) return component;
  for (const { name } of declared.inputs)
    for (const one of parted(memberType(declared.className, name, declarations) ?? '', '|')) {
      const item = itemOf(LISTED.exec(one)?.[1] ?? '', declarations);
      if (item === null) continue;
      return { ...component, stand: { ...component.stand, items: { [name]: `[${item}]` } } };
    }
  return component;
}
