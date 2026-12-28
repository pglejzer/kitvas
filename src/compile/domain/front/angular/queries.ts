// What a declaration lists, read as data: the names it gives and the directives made on its host;
// its queries, what each fills and asks for, the members a content query makes state, and the
// member a view query fills with the first template of the class's own.

import { isMarker, isRecord } from './literal.ts';
import { type ClassMembers, type ModuleScope, membersOf, pattern } from './members.ts';

/**
 * The names a list of a declaration names, by the last part of each: an entry's `key` (`{ provide:
 * TOKEN, … }` of `providers`, `{ directive: Class, … }` of `hostDirectives`), or a bare name.
 */
export const namedBy = (value: unknown, key: string): string[] =>
  Array.isArray(value)
    ? value.flatMap((item) => {
        const named = isRecord(item) ? item[key] : item;
        return isMarker(named) ? [named.$ref.split('.').at(-1) ?? named.$ref] : [];
      })
    : [];

/** The host directives a declaration names, each with the names of the inputs it hands on. */
export const hostedBy = (value: unknown): { name: string; inputs: string[] }[] =>
  Array.isArray(value)
    ? value.flatMap((item: unknown) => {
        const given = isRecord(item) && Array.isArray(item.inputs) ? item.inputs : [];
        const inputs = given.filter((each): each is string => typeof each === 'string');
        return namedBy([item], 'directive').map((name) => ({ name, inputs }));
      })
    : [];

/** The last name of an expression's text: `i1.Item` and `forwardRef(() => Item)` are `Item`. */
const lastName = (text: string): string | null => /[\w$]+(?=[^\w$]*$)/.exec(text)?.[0] ?? null;

/** The first reference name a query asks for (`predicate: ["header"]`); null when it asks for none. */
const refOf = (predicate: unknown): string | null => {
  const first: unknown = Array.isArray(predicate) ? predicate[0] : null;
  return typeof first === 'string' ? first : null;
};

/**
 * The fields a declaration's queries fill, whether each keeps only its first match, and the class
 * or token it asks for (null for a template's reference names), or the first reference name it
 * asks for (`ref`; null when it asks for a class or a token).
 */
export const queriesOf = (
  value: unknown,
): { name: string; first: boolean; predicate: string | null; ref: string | null }[] =>
  Array.isArray(value)
    ? value.flatMap((query) =>
        isRecord(query) && typeof query.propertyName === 'string'
          ? [
              {
                name: query.propertyName,
                first: query.first === true,
                predicate: isMarker(query.predicate) ? lastName(query.predicate.$ref) : null,
                ref: refOf(query.predicate),
              },
            ]
          : [],
      )
    : [];

/**
 * The field a view query fills with the first template of the class's own: one that asks for the
 * framework's template class, or for a reference name an `<ng-template>` of its `template` carries
 * (one with an export name reads a directive on it). Null when none.
 */
export const firstTemplateOf = (viewQueries: unknown, template: string): string | null =>
  queriesOf(viewQueries).find(
    ({ first, predicate, ref }) =>
      first &&
      (predicate === 'TemplateRef' ||
        (ref !== null &&
          new RegExp(`<ng-template\\b[^>]*\\s#${pattern(ref)}(?![\\w=-])`).test(template))),
  )?.name ?? null;

/**
 * The class's members. A content query is a state empty at rest: an example puts only text in the
 * component, so a list matches nothing (`[]`) and a first match is none (`null`). A view query
 * fills from the component's own template, so it is left out.
 */
export function declaredMembers(
  data: Record<string, unknown>,
  body: string,
  scope: ModuleScope,
): ClassMembers {
  const contents = queriesOf(data.queries);
  const queried = new Set([...contents, ...queriesOf(data.viewQueries)].map((one) => one.name));
  const members = membersOf(body, queried, scope);
  const empty = contents.map(({ name, first }) => [name, first ? 'null' : '[]'] as const);
  return { ...members, states: { ...members.states, ...Object.fromEntries(empty) } };
}
