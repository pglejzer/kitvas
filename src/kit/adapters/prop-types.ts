// What a validator of React's runtime prop checks (the `prop-types` API) says a prop takes, as the
// type reader's facts. Pure: the syntax reader (`js-props.ts`) names the validator, this table
// reads it.

import type { TypeFacts } from '../../compile/index.ts';

/**
 * A validator as the syntax names it: `name` is the member read off what the module imported or
 * required from `prop-types`; `literals` the string literals of `oneOf`'s array, none when one of
 * its members is no string literal; `members` the validators of `oneOfType`.
 */
export type Validator = { name: string; literals: string[]; members: Validator[] };

const NONE: TypeFacts = {
  literals: [],
  kinds: [],
  returns: [],
  node: false,
  element: false,
  elementType: false,
  takesTag: false,
  generic: false,
  unknown: false,
  enumeration: false,
  named: '',
  family: '',
  takesEmpty: false,
  takesElement: false,
  elements: [],
};

const OBJECT: Partial<TypeFacts> = { kinds: ['object'] };
const ARRAY: Partial<TypeFacts> = { kinds: ['array'] };

const KINDS = new Map<string, Partial<TypeFacts>>([
  ['bool', { kinds: ['boolean'] }],
  ['number', { kinds: ['number'] }],
  ['string', { kinds: ['string'] }],
  ['func', { kinds: ['callable'] }],
  ['node', { node: true }],
  ['element', { element: true }],
  ['elementType', { elementType: true, takesTag: true }],
  ['array', ARRAY],
  ['arrayOf', ARRAY],
  ['object', OBJECT],
  ['objectOf', OBJECT],
  ['shape', OBJECT],
  ['exact', OBJECT],
  ['instanceOf', OBJECT],
]);

/** A union of facts: literals and kinds joined, each flag set when any member sets it. */
function joined(all: TypeFacts[]): TypeFacts {
  const any = (flag: 'node' | 'element' | 'elementType' | 'takesTag' | 'unknown'): boolean =>
    all.some((facts) => facts[flag]);
  return {
    literals: [...new Set(all.flatMap((facts) => facts.literals))],
    kinds: [...new Set(all.flatMap((facts) => facts.kinds))].sort(),
    returns: [],
    node: any('node'),
    element: any('element'),
    elementType: any('elementType'),
    takesTag: any('takesTag'),
    generic: false,
    unknown: any('unknown'),
    enumeration: false,
    named: '',
    family: '',
    takesEmpty: false,
    takesElement: false,
    elements: [],
  };
}

/** `symbol`, `any` and a validator of the package's own are unknown. */
export function validatorFacts(validator: Validator): TypeFacts {
  if (validator.name === 'oneOf') {
    return { ...NONE, literals: validator.literals, unknown: validator.literals.length === 0 };
  }
  if (validator.name === 'oneOfType') return joined(validator.members.map(validatorFacts));
  const kind = KINDS.get(validator.name);
  return kind === undefined ? { ...NONE, unknown: true } : { ...NONE, ...kind };
}
