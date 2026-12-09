// One row's own class for a part of a row component (ADR 0072, the key from the page). A list of
// another file draws the component, so no list stands around the element in its own file and its
// key is written at the call site. The page tells the row's key and the chain of property names
// of the row's props that holds it in every drawn row (`RowEvidence`); here that chain is read
// through the component's first parameter: the whole one (`p.member.id`) or the local name of a
// destructured prop (`{ member: person }` gives `person.id`). The key and each name are checked,
// so only a class part and a chain of property names reach the file. Whether the caller draws
// this very component is for the app to check, with the name answered here. Pure.

import {
  MAX_READ_SEGMENTS,
  READ_SEGMENT,
  ROW_KEY,
  type RowEvidence,
} from '../../../shared/index.ts';
import { componentOf, paramText, statementAt, statementsIn, textOf } from '../carry/statements.ts';
import { CLASS_NAME } from '../ops.ts';
import type { Refusal } from '../types.ts';
import { givesModifier, type ItemClass } from './item-class.ts';
import { aroundOf } from './nest.ts';
import { declarationOf, patternNames } from './scope.ts';

/** The row's class, and the name of the component the element stands in. */
export type RowClass = ItemClass & { component: string };

/**
 * The own class of the row `row` names for the element whose `<` is at `at`, whose style class is
 * `base`. `item-key`: the key makes no class, the chain is no chain of names, or the component's
 * first parameter does not bind its first name where the element reads it.
 */
export function rowClassAt(
  text: string,
  at: number,
  base: string,
  row: RowEvidence,
): RowClass | Refusal {
  const { key, read } = row;
  if (!ROW_KEY.test(key) || !CLASS_NAME.test(`${base}--${key}`)) return 'item-key';
  if (read.length === 0 || read.length > MAX_READ_SEGMENTS) return 'item-key';
  if (!read.every((segment) => READ_SEGMENT.test(segment))) return 'item-key';
  const around = aroundOf(text, at);
  const file = around?.regions[0];
  if (around === null || file === undefined) return 'not-found';
  const holder = statementAt(statementsIn(file, 0, file.tokens.length), at);
  const component = holder === undefined ? null : componentOf(file, holder);
  const name = holder?.declares[0];
  const first = component === null ? null : paramText(file, component.params, 0);
  if (component === null || name === undefined || first === null) return 'item-key';
  if (textOf(file, first).startsWith('...')) return 'item-key';
  const [head, ...rest] = read;
  const bound = patternNames(file, first.from, first.to);
  const [only] = bound;
  const whole = bound.length === 1 && only?.depth === 0 ? only.name : null;
  const local = whole ?? bound.find((one) => one.depth === 1 && one.key === head)?.name;
  if (local === undefined) return 'item-key';
  // The name the element reads must be the parameter's, not one bound again on the way in.
  if (declarationOf(around.regions, local, at)?.at !== component.start) return 'item-key';
  const expr = (whole === null ? [local, ...rest] : [local, ...read]).join('.');
  return {
    className: `${base}--${key}`,
    expr,
    inTsx: givesModifier(text, at, base, expr),
    component: name,
  };
}
