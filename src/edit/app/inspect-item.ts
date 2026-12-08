// "This item" (ADR 0072): the inspect asked with `scope=item` and a copy's path answers for the
// item's own class (`plans__card--pro`), the class a style edit in that scope writes. Its rows
// show the item rule's value where that rule sets the property, else the value every item
// shares. A shared value names its class (the panel says it is for all items) but no part of a
// shorthand, and the widths and states are the item rule's own: a write in this scope goes into
// the item's rule, never into the shared one, so nothing it reads may stand in the shared rule.
// A part of a row component a list of another file draws is named by the row the page told
// (`item-class-row.ts`). An element with no class yet answers the class a style edit adds first.

import type { RowEvidence } from '../../shared/index.ts';
import { type ItemClass, itemClassAt } from '../domain/list/item-class.ts';
import { rowClassAt } from '../domain/list/item-class-row.ts';
import { readRule, scssOverrides, varKindOf } from '../domain/style/apply-scss.ts';
import { type SourceInput, styleSource } from '../domain/style/source.ts';
import {
  type Refusal,
  type RuleView,
  STYLE_PROPERTIES,
  type StyleProperty,
  type StyleSource,
} from '../domain/types.ts';
import type { InspectView } from './inspect.ts';

/**
 * The inspect's `itemScope` (`InspectSchema`): the item's own class for the copy at `path`, and
 * whether the element's `className` gives it already; or why the item can have none. `row`: the
 * row the page told, when the class is named by it. `newClass`: the element has no class yet, so
 * a style edit writes this one first.
 */
export type ItemScope =
  | { className: string; inTsx: boolean; path: number[]; row?: RowEvidence; newClass?: string }
  | { refused: Refusal };

/** What the scope reads besides the view: the element in its text, the section SCSS, the rows. */
export type ItemRead = {
  text: string;
  /** The offset of the element's `<`. */
  at: number;
  /** The copy the item is (ADR 0060); without one the item cannot be named. */
  path: readonly number[] | undefined;
  format: 'scss' | 'tailwind';
  scss: string | undefined;
  /** The input the view's rows were read with. */
  input: Omit<SourceInput, 'property'>;
  /**
   * The row the page told for a part of a row component a list of another file draws, and the
   * tag of the element its `caller` names (`null` when that is not found); `null` when not told.
   */
  row: { evidence: RowEvidence; callerTag: string | null } | null;
};

/** The class of the copy: by its list in this file, else (`row`) by the row the page told. */
function classOf(
  read: ItemRead,
  row: ItemRead['row'],
  path: number[],
  base: string,
): ItemClass | Refusal {
  if (row === null) return itemClassAt(read.text, read.at, path, base);
  const found = rowClassAt(read.text, read.at, base, row.evidence);
  // The page read the props of the component the caller draws: it must be this one.
  return typeof found === 'string' || found.component === row.callerTag ? found : 'item-key';
}

function scopeOf(view: InspectView, read: ItemRead): ItemScope {
  if (read.format === 'tailwind') return { refused: 'utility' };
  // A list of this file names the copy; with none, only the row the page told can.
  const row = view.list === null ? read.row : null;
  if (view.list === null && row === null) return { refused: 'not-list-item' };
  const shared = view.styleClass;
  if (shared === null) return { refused: 'no-classname' };
  const path = [...(read.path ?? [])];
  const found = classOf(read, row, path, shared.className);
  if (typeof found === 'string') return { refused: found };
  return {
    className: found.className,
    inTsx: found.inTsx,
    path,
    ...(row === null ? {} : { row: row.evidence }),
    ...(shared.exists ? {} : { newClass: shared.className }),
  };
}

/** The item rule's source where it holds the property; else the shared one, without its part. */
function sourceOf(own: StyleSource, shared: StyleSource): StyleSource {
  if (own.kind === 'scss') return own;
  if (shared.kind !== 'scss') return shared;
  const { className, value, offKit } = shared;
  return { kind: 'scss', className, value, offKit };
}

/**
 * The view read for the item's own class when the element and the copy give one (`itemScope`
 * says which); else the view as it is, with the reason in `itemScope`.
 */
export function itemScoped(view: InspectView, read: ItemRead): InspectView {
  const scope = scopeOf(view, read);
  if ('refused' in scope) return { ...view, itemScope: scope };
  const { className } = scope;
  const found = read.scss === undefined ? null : readRule(read.scss, className);
  const rule: RuleView | null = found === null || found === 'ambiguous' ? null : found;
  const styles = Object.fromEntries(
    STYLE_PROPERTIES.map((property) => [
      property,
      sourceOf(styleSource({ ...read.input, rule, property }), view.styles[property]),
    ]),
  ) as Record<StyleProperty, StyleSource>;
  const overrides: InspectView['overrides'] =
    rule === null || read.scss === undefined
      ? []
      : scssOverrides(read.scss, className, varKindOf(read.input.tokenGroups)).map((each) => ({
          ...each,
          utility: null,
        }));
  return {
    ...view,
    styleClass: { className, exists: true },
    scss:
      view.scss === null
        ? null
        : {
            ...view.scss,
            rule: found !== null,
            declarations: (rule?.declarations ?? []).map(({ property, value, offKit }) => ({
              property,
              value,
              offKit,
            })),
            nested: rule?.nested ?? [],
          },
    styles,
    overrides,
    itemScope: scope,
  };
}
