// What the hosts of the package's directives give an element of a view: their static classes and
// attributes, and the members their bindings are read with when the element binds their inputs.

import type { Members } from './names.ts';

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
