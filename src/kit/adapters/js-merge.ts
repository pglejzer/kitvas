// The props of a component declared in a JavaScript module: what its runtime declarations and the
// names it reads say (`js-props.ts`), merged with what the checker reads of its last signature. Of a
// component of a typed module, whose types say no default, only the defaults are taken from its code.

import type { DocTag, PropFacts } from '../../compile/index.ts';
import type { RuntimeComponent, RuntimeProp } from './js-props.ts';
import { validatorFacts } from './prop-types.ts';

/** The literal default the code gives a prop, as its documentation would name it. */
const defaultTags = (prop: RuntimeProp): DocTag[] =>
  prop.default === undefined ? [] : [{ name: 'default', text: JSON.stringify(prop.default) }];

/** `checked` with the defaults the code gives; one the documentation names stays. */
export const withDefaults = (
  runtime: RuntimeComponent | undefined,
  checked: PropFacts[],
): PropFacts[] =>
  checked.map((prop) => {
    const own = runtime?.props.find((one) => one.name === prop.name);
    return own === undefined || prop.tags.some((tag) => tag.name === 'default')
      ? prop
      : { ...prop, tags: [...prop.tags, ...defaultTags(own)] };
  });

/**
 * Each runtime prop in its order, then the checker's props it lacks, as the checker reads them. A
 * runtime prop's type is its validator's, else the checker's when known; `children` nothing declares
 * is a node (what JSX nests between the tags), any other name is unknown.
 */
export function mergedProps(
  runtime: RuntimeComponent,
  checked: PropFacts[],
  declaration: string,
): PropFacts[] {
  const byName = new Map(checked.map((prop) => [prop.name, prop]));
  const own = runtime.props.map((prop): PropFacts => {
    const known = byName.get(prop.name);
    const undeclared = {
      name: prop.name === 'children' ? 'node' : 'any',
      literals: [],
      members: [],
    };
    const type =
      prop.validator !== undefined
        ? validatorFacts(prop.validator)
        : known !== undefined && !known.type.unknown
          ? known.type
          : validatorFacts(undeclared);
    return {
      name: prop.name,
      optional: prop.validator !== undefined ? !prop.required : (known?.optional ?? true),
      type,
      fromReact: false,
      declaredBy: [],
      declaration: `${declaration}.${prop.name}`,
      doc: prop.doc,
      tags: defaultTags(prop),
    };
  });
  const names = new Set(runtime.props.map((prop) => prop.name));
  return [...own, ...checked.filter((prop) => !names.has(prop.name))];
}
