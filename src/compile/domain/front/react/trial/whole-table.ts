// One whole table written from a family's own parts, with an open component in it.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { closest, inChain, wrapped } from './chains.ts';
import { familyOf } from './family.ts';
import { PARENT_TAGS } from './html-content.ts';
import type { Variant } from './trial.ts';
import { withFlags, withOwnFlags } from './variants.ts';

/**
 * `held`, the example of `c`, in one whole table of the parts of its family that drew one's
 * elements (`tags`), as a table may refuse a row whose cells are not as many as its columns, or one
 * with no column that heads its rows: as the cell of its one row, then in its one heading column,
 * whose flags are on. Each table plain, then inside each other part that may hold it. Not covered: a
 * family with no part for one of the levels, and a head that needs a row written in it.
 */
export function inWholeTable(
  c: DescribedComponent,
  held: DescribedExample,
  components: DescribedComponent[],
  tags: Map<string, string>,
): Variant[] {
  const names = components.map((m) => m.name);
  const family = familyOf(c.name, names);
  const others = components.filter((m) => m.name !== c.name && familyOf(m.name, names) === family);
  const part = (tag: string): DescribedComponent | undefined =>
    closest(
      c.name,
      others.filter((m) => tags.get(m.name) === tag),
    );
  const table = part('table');
  const head = part('thead');
  const column = part('th');
  const body = part('tbody');
  const row = part('tr');
  if (!table || !head || !column?.alone || !body || !row) return [];
  const noRows = body.bare ?? body.alone;
  if (noRows === null) return [];
  const tables = [
    [inChain([head], withFlags(column, column.alone)), inChain([body, row], held)],
    [inChain([head, withOwnFlags(column)], held), noRows],
  ];
  const holders = others.filter(
    (m) => m !== table && m.opening !== null && PARENT_TAGS[tags.get(m.name) ?? ''] === undefined,
  );
  return tables.flatMap((parts) => {
    const inner = {
      title: 'Default',
      code: parts.map((one) => one.code).join(''),
      imports: parts.flatMap((one) => one.imports),
    };
    return [[], ...holders.map((h) => [h])].map((outer) => wrapped([...outer, table], inner));
  });
}
