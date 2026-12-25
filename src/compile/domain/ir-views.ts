// The node of the component IR (`ir.ts`) for a template a directive of the package draws where it
// stands: the class of that directive decides which views show, so the copy makes it there.

import type { IrExpr, IrNode } from './ir.ts';

export type IrViews = {
  kind: 'views';
  /** The directive the template stands on, by its class's name. */
  directive: string;
  /** What the template binds to its inputs, by the input's member. */
  inputs: Record<string, IrExpr>;
  /** The local `children` read the context of their view by: no other template's of the component. */
  given: string;
  /** The template's own named fragments `inputs` hand it, each read as the function that draws it. */
  fragments: string[];
  /** The template itself, drawn for each view the directive makes of it. */
  children: IrNode[];
};
