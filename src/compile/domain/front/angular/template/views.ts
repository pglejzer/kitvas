// A template that stands on a directive of the package, or of a base, whose class draws views of it:
// in its place (`<ng-container *shown="value; let item">`, `<ng-template [shown]="value">…`), or
// somewhere else in the page, handed on (a panel attached elsewhere once open). Which views show, and
// with which context, is that class's to say, so the node keeps the directive, what it is given and
// the template, and the copy makes the directive there. And the names a template gives (`#name`).

import type { AST, TmplAstBoundEvent, TmplAstReference, TmplAstTemplate } from '@angular/compiler';
import type { IrExpr, IrListener, IrNode } from '../../../ir.ts';
import { pattern } from '../members.ts';
import { isTemplate, part, type Scope, toExpr, type Use } from '../names.ts';
import { fromContext, plain, sourced } from '../outlets.ts';
import { drawnElsewhere } from '../parts.ts';
import type { Walk } from '../template.ts';
import type { Motion } from './motion.ts';

/** The tag a directive's selector is held against on a template, whatever element it is written on. */
const TAG = 'ng-template';

/** What the package's selectors make of the directives on an element or a template. */
export type DirectiveMatchers = {
  /**
   * The directive the element matches that has the output `name`: its class and the output's
   * member; null when none has it.
   */
  directiveOutput(
    tag: string,
    attributes: string[],
    name: string,
  ): NonNullable<IrListener['output']> | null;
  /** The class of the directive the element matches that a template names by `name`, or null. */
  directiveNamed(tag: string, attributes: string[], name: string): string | null;
  /** Whether a template may name the instance of `component` by `name` (`#x="name"`). */
  exportsAs(component: string, name: string): boolean;
  /**
   * The one directive that draws a template with these attributes, and whether it hands the
   * template on to be drawn somewhere else; null for none, and for several.
   */
  drawing(tag: string, attributes: string[]): { directive: string; elsewhere: boolean } | null;
};

/**
 * The names the template gives an element: its own (`#name`, or `#name="exportName"` where the
 * `component` it is exports that name), and those of the directives on it (`#name="exportName"`),
 * each with the directive's class.
 */
export function namesOf(
  walk: Walk,
  tag: string,
  attributes: string[],
  component: string | null,
  references: TmplAstReference[],
): { ref?: string; reads?: Record<string, string> } {
  const ref = references.find(
    ({ value }) =>
      value === '' || (component !== null && walk.matchers.exportsAs(component, value)),
  )?.name;
  const reads = references.flatMap(({ name, value }): [string, string][] => {
    const directive = value === '' ? null : walk.matchers.directiveNamed(tag, attributes, value);
    return directive === null ? [] : [[name, directive]];
  });
  return {
    ...(ref === undefined ? {} : { ref }),
    ...(reads.length === 0 ? {} : { reads: Object.fromEntries(reads) }),
  };
}

/**
 * The node of a template a directive draws: in its place when it stands there alone, or somewhere
 * else, with any others beside it. `draw` reads what the template holds with the names its context
 * gives, `listen` a listener on it. A named template of the component an input reads is handed as the
 * function that draws it. The slot of an outlet given values that it holds alone draws one part of the
 * content for each view (`each`). Nothing for one that no such node holds and that is drawn
 * somewhere else (`drawnElsewhere`). Null for any other: one with an input, an output or a name that is no
 * directive's, one that holds nothing, and one that hands a template with names or attributes of its
 * own, which that function cannot draw.
 */
export function viewsOf(
  walk: Walk,
  node: TmplAstTemplate,
  use: Omit<Use, 'readBy'>,
  listen: (output: TmplAstBoundEvent) => IrListener | Motion,
  draw: (scope: Scope) => IrNode[],
): IrNode[] | null {
  // Written on an element's own line, the rest on that element is the element's.
  const onLine = node.templateAttrs.length > 0;
  const all = onLine ? node.templateAttrs : [...node.attributes, ...node.inputs];
  const references = onLine ? [] : node.references;
  const other = (): IrNode[] | null =>
    !onLine && references.length === 0 && drawnElsewhere(walk, node) ? plain(walk, []) : null;
  const names = all.map((each) => each.name);
  const drawing = walk.matchers.drawing(TAG, names);
  if (node.children.length === 0 || drawing === null) return other();
  const { directive, elsewhere } = drawing;
  const texts = all.flatMap((each) => ('type' in each ? [] : [[each.name, each.value] as const]));
  const directives = walk.matchers.directivesOf(TAG, names, Object.fromEntries(texts));
  const outputs = (onLine ? [] : node.outputs).map((output) => ({
    output,
    made: walk.matchers.directiveOutput(TAG, names, output.name),
  }));
  const { reads = {} } = namesOf(walk, TAG, names, null, references);
  if (
    elsewhere
      ? Object.keys(reads).length < references.length || outputs.some(({ made }) => made === null)
      : Object.keys(directives).length > 1 || references.length + outputs.length > 0
  )
    return other();
  const bound: { directive: string; member: string; inner: AST; source: string }[] = [];
  for (const each of all) {
    if (!('type' in each)) continue;
    const taken = walk.matchers.directiveInput(TAG, names, each.name);
    if (taken === null) return other();
    const { directive: whose, member } = taken;
    bound.push({ directive: whose, member, ...sourced(walk, each.value) });
  }
  const handed = [...walk.fragments].filter(([name]) => {
    const read = new RegExp(`(?<![\\w$.])${pattern(name)}(?![\\w$])`);
    return isTemplate(use.locals, name) && bound.some(({ source }) => read.test(source));
  });
  if (handed.some(([, one]) => [one.variables, one.attributes, one.inputs].flat().length > 0))
    return other();

  const { reading } = walk;
  const outside = reading.elsewhere;
  reading.elsewhere ||= elsewhere;
  const own = handed.map(([name]): [string, IrExpr] => [
    name,
    { kind: 'read', from: 'local', name: `$${name}` },
  ]);
  const at: Use = {
    ...use,
    readBy: elsewhere ? 'directive' : 'text',
    locals: new Map([...use.locals, ...own]),
  };
  for (const { directive: whose, member, inner, source } of bound)
    directives[whose] = {
      ...directives[whose],
      [member]: part(reading, () => toExpr(inner, source, reading, at)),
    };
  const { [directive]: inputs = {}, ...beside } = directives;
  const listeners = outputs.flatMap(({ output, made }) => {
    const listener = listen(output);
    return 'motion' in listener || made === null ? [] : [{ ...listener, output: made }];
  });
  const given = `$given${node.sourceSpan.start.offset}$`;
  const children = draw(fromContext(use.locals, node, given));
  // The outlet each view gives its item draws the part of the content for it.
  const [only, more] = children;
  const outlet = walk.outlets.find((one) => one.given && one.node === only);
  if (outlet !== undefined && more === undefined) outlet.node.each = given;
  const made = plain<IrNode>(walk, {
    kind: 'views',
    directive,
    inputs,
    given,
    fragments: handed.map(([name]) => name),
    children,
    ...(elsewhere ? { elsewhere: { beside, listeners, reads } } : {}),
  });
  reading.elsewhere = outside;
  return [made];
}
