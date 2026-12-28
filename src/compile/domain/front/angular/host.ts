// What the hosts of the package's directives give an element of a view: their static classes and
// attributes, and the members their bindings are read with when the element binds their inputs.

import { HOST_TAG, type IrBinding, type IrExpr } from '../../ir.ts';
import type { Members } from './names.ts';
import type { Matchers } from './template.ts';

/** The static classes and attributes the hosts of the directives on an element give it. */
export type HostStatics = { classes: string[]; attributes: Record<string, string> };

/** None: a directive's host binding read with them reads only the names it is given. */
export const NO_MEMBERS: Members = {
  props: new Map(),
  events: new Set(),
  constants: new Map(),
  states: new Map(),
  templates: new Map(),
  returns: new Map(),
  holds: new Map(),
};

/**
 * An element's own attributes with what the hosts of its directives give it: each attribute it
 * lacks, and the classes after its own class, once each.
 */
export function withHost(
  attributes: Record<string, string>,
  host: HostStatics,
): Record<string, string> {
  const joined = { ...attributes };
  for (const [name, value] of Object.entries(host.attributes)) joined[name] ??= value;
  const own = (attributes.class ?? '').split(/\s+/).filter(Boolean);
  const added = host.classes.filter((name) => !own.includes(name));
  if (added.length > 0) joined.class = [...own, ...added].join(' ');
  return joined;
}

/**
 * What each of a component's several tags alone brings its element: the directives it matches, by
 * tag, and the static classes and attributes of their hosts the component's own (`has`, and what it
 * binds, `binds`) lacks, each bound while the component is drawn with that tag.
 */
export function broughtBy(
  tags: string[],
  has: HostStatics,
  binds: IrBinding[],
  matchers: Matchers,
): { onTag: Record<string, string[]>; bound: IrBinding[] } {
  const onTag = tags
    .map((tag) => [tag, Object.keys(matchers.directivesOf(tag, [], {}))] as const)
    .filter(([, names]) => names.length > 0);
  const classes: IrBinding[] = [];
  // One binding for each attribute, whichever tags give it.
  const attributes = new Map<string, IrExpr>();
  for (const [tag] of onTag) {
    const drawn: IrExpr = {
      kind: 'binary',
      op: '===',
      left: { kind: 'read', from: 'tag', name: HOST_TAG },
      right: { kind: 'literal', value: tag },
    };
    const host = matchers.hostOf(tag, []);
    for (const name of host.classes)
      if (!has.classes.includes(name)) classes.push({ target: 'class', name, value: drawn });
    for (const [name, value] of Object.entries(host.attributes)) {
      if (name in has.attributes) continue;
      if (binds.some((one) => one.target === 'attribute' && one.name === name)) continue;
      const yes: IrExpr = { kind: 'literal', value };
      const no: IrExpr = attributes.get(name) ?? { kind: 'literal', value: null };
      attributes.set(name, { kind: 'conditional', test: drawn, yes, no });
    }
  }
  const given = [...attributes].map(
    ([name, value]): IrBinding => ({ target: 'attribute', name, value }),
  );
  return { onTag: Object.fromEntries(onTag), bound: [...classes, ...given] };
}
