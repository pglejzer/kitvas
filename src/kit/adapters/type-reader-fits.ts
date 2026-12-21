// What a provider's optional object props take: the value exports of its module whose type is
// assignable to the prop's type (a theme provider's `theme`, typed as a partial of the full theme).

import type { PropFacts } from '../../compile/index.ts';
import type { TsSignature, TsType } from './type-reader-api.ts';
import { type Reading, typed } from './type-reader-props.ts';

/** A value export that is no component and no callable, of a type. */
export type FitValue = { name: string; module: string; type: TsType };

/**
 * The props of a provider's signature, each optional prop typed by a named object with the names of
 * the values of `module` that fit it, in the order of `values`. `cache` holds the names by type id
 * and module, so a type shared by many providers is checked once.
 */
export function withFits(
  reading: Reading,
  signature: TsSignature,
  props: PropFacts[],
  module: string,
  values: FitValue[],
  cache: Map<string, string[]>,
): PropFacts[] {
  const { checker } = reading;
  const param = checker.getParameterType(signature, 0);
  if (param === undefined || param.isUnionType()) return props;
  const types = new Map(
    typed(checker, checker.getPropertiesOfType(param)).map(([symbol, type]) => [symbol.name, type]),
  );
  return props.map((prop) => {
    const type = types.get(prop.name);
    if (
      type === undefined ||
      !prop.optional ||
      prop.fromReact ||
      prop.type.named === '' ||
      prop.type.kinds.join() !== 'object'
    ) {
      return prop;
    }
    const target = checker.getNonNullableType(type) ?? type;
    const key = `${target.id}:${module}`;
    let fits = cache.get(key);
    if (fits === undefined) {
      fits = values
        .filter(
          (value) => value.module === module && checker.isTypeAssignableTo(value.type, target),
        )
        .map((value) => value.name);
      cache.set(key, fits);
    }
    return fits.length === 0 ? prop : { ...prop, fits };
  });
}
