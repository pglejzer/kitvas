// What a parent gave, split into declared props and attrs.
// The casting and the listener rule follow Vue's runtime-core (MIT, (c) Yuxi (Evan) You).

import { camelize } from 'vue';
import { type Instance, runIn, type Values } from './instance.ts';
import { optionsOf } from './options.ts';

export type PropRule = {
  type?: unknown;
  default?: unknown;
  required?: boolean;
  skipFactory?: boolean;
};

/** Vue's own names, which reach neither the props nor the attrs. */
const RESERVED = new Set(['key', 'ref', 'ref_for', 'ref_key']);

export const hyphenate = (name: string): string =>
  name.replace(/\B([A-Z])/g, (_, letter: string) => `-${letter}`).toLowerCase();

function isEmitListener(emits: Set<string>, key: string): boolean {
  if (!/^on[^a-z]/.test(key)) return false;
  const event = key.slice(2);
  const name = event === 'Once' ? event : event.replace(/Once$/, () => '');
  return (
    emits.has(name.charAt(0).toLowerCase() + name.slice(1)) ||
    emits.has(hyphenate(name)) ||
    emits.has(name)
  );
}

/** A declared prop's value: its default, and what a Boolean makes of nothing or of `''`. */
function castOf(inst: Instance, name: string, rule: PropRule, props: Values): unknown {
  const absent = !Object.hasOwn(props, name);
  const hasDefault = Object.hasOwn(rule, 'default');
  let value = props[name];
  if (hasDefault && value === undefined) {
    const given = rule.default;
    if (rule.type !== Function && !rule.skipFactory && typeof given === 'function') {
      if (!Object.hasOwn(inst.defaults, name)) {
        inst.defaults[name] = runIn(inst, 'setup', () => given.call(null, props));
      }
      value = inst.defaults[name];
    } else {
      value = given;
    }
  }
  const types = [rule.type].flat();
  const boolean = types.indexOf(Boolean);
  if (boolean < 0) return value;
  if (absent && !hasDefault) return false;
  const string = types.indexOf(String);
  const meansTrue = string < 0 || boolean < string;
  return meansTrue && (value === '' || value === hyphenate(name)) ? true : value;
}

export function splitProps(inst: Instance, raw: Values | null): { props: Values; attrs: Values } {
  const { props: rules, emits } = optionsOf(inst.type);
  const props: Values = {};
  const attrs: Values = {};
  for (const [key, value] of Object.entries(raw ?? {})) {
    if (RESERVED.has(key) || key.startsWith('onVnode')) continue;
    const name = camelize(key);
    if (Object.hasOwn(rules, name)) props[name] = value;
    else if (!isEmitListener(emits, key)) attrs[key] = value;
  }
  for (const [name, rule] of Object.entries(rules)) {
    props[name] = castOf(inst, name, rule, props);
  }
  return { props, attrs };
}
