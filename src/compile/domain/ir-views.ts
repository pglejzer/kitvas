// The node of the component IR (`ir.ts`) for a template a directive of the package draws, where it
// stands or somewhere else in the page: the class of that directive decides which views show and
// where they are put, so the copy makes it there.

import type { IrExpr, IrListener, IrNode } from './ir.ts';

export type IrViews = {
  kind: 'views';
  /** The directive the template stands on, by its class's name. */
  directive: string;
  /** What the template binds to its inputs, by the input's member. */
  inputs: Record<string, IrExpr>;
  /**
   * The local `children` read the context of their view by: no other template's of the component.
   * Where they are only an outlet given the item, its slot names it too (`each`): each view draws
   * there the part of the content that stands at its item's place.
   */
  given: string;
  /** The template's own named fragments `inputs` hand it, each read as the function that draws it. */
  fragments: string[];
  /** The template itself, drawn for each view the directive makes of it. */
  children: IrNode[];
  /**
   * Only for a template its directive hands on to be drawn somewhere else in the page, once open:
   * nothing of it shows at rest.
   */
  elsewhere?: {
    /** The other directives on the template, by class, each with what is bound to its inputs. */
    beside: Record<string, Record<string, IrExpr>>;
    /** What the template hears of the outputs of them all (`output` names whose). */
    listeners: IrListener[];
    /** The names the template gives its directives (`#name="exportName"`), with the class of each. */
    reads: Record<string, string>;
  };
};
