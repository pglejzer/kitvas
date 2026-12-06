// `components/<Name>.behaviour.ts`: a typed skeleton of the members the front end left open. The
// view reads each one from it, so the file is the whole of what is left to write by hand.

import type { IrComponent } from '../ir.ts';
import { callKey, callSets, callsKey, openMembers } from './names.ts';

const aside = (text: string): string =>
  text.replace(/\s+/g, ' ').replaceAll('*/', '* /').slice(0, 100);

/**
 * The text of the value of each open member the view reads (`openMembers`), and whether the
 * package's own render held it. A `measured` member starts at the value that render held in every
 * example; a member the view calls returns it, and one it calls with several sets of arguments
 * returns the value held for each set, by its arguments, as does one it calls with an argument that
 * is no literal, for each call that render made of it (`callsKey`). A state starts at its value at
 * rest: the look is right, only how it changes is left to write.
 */
export function memberValues(
  component: IrComponent,
  measured: Record<string, unknown>,
): Map<string, { value: string; held: boolean }> {
  const calls = callSets(component);
  const values = new Map<string, { value: string; held: boolean }>();
  for (const [member, { called, rest }] of openMembers(component)) {
    // Called with several sets of arguments, it holds a value for each set, under its call.
    const sets = calls.get(member) ?? [];
    const keys = sets.length > 1 ? sets.map((set) => callKey(member, set)) : [member];
    // Called with an argument that is no literal, it holds the calls kept of it, already by their
    // arguments.
    const one = calls.get(member) === null ? callsKey(member) : member;
    const byCall = keys.length > 1 || one !== member;
    const held = (keys.length > 1 ? keys : [one]).every((key) => Object.hasOwn(measured, key));
    const answers = Object.fromEntries(
      sets.map((set, index) => [JSON.stringify(set), measured[keys[index] ?? member]]),
    );
    const at = held ? JSON.stringify(keys.length > 1 ? answers : measured[one]) : undefined;
    const byArgs = `(${at} as Record<string, unknown>)[JSON.stringify(args)]`;
    const value = !called
      ? `${at ?? (rest === undefined ? 'undefined' : JSON.stringify(rest))} as unknown`
      : at !== undefined && byCall
        ? `(...args: unknown[]): unknown => ${byArgs}`
        : `(..._args: unknown[]): unknown => ${at === undefined ? 'undefined' : `(${at})`}`;
    values.set(member, { value, held });
  }
  return values;
}

/**
 * The skeleton of a component's open members the view reads, but those its package's own class
 * code answers (`carried`), below its first line (`SKELETON`, which the description puts above
 * it); null when none is left. Each starts at its value (`memberValues`).
 */
export function behaviourOf(
  component: IrComponent,
  measured: Record<string, unknown>,
  carried: ReadonlySet<string>,
): string | null {
  const members = [...openMembers(component)].filter(([member]) => !carried.has(member));
  if (members.length === 0) return null;
  const name = component.name;
  const values = memberValues(component, measured);
  const lines = members.flatMap(([member, { rest }]) => {
    const entries = component.open.filter((entry) => entry.name === member);
    const read = [...new Set(entries.map((entry) => `${entry.readBy} at ${entry.where}`))]
      .slice(0, 3)
      .join(', ');
    const { value, held } = values.get(member) ?? { value: 'undefined as unknown', held: false };
    const note = held ? "Measured in the package's own render, the same in every example. " : '';
    const state = rest === undefined || held ? '' : ' A state, at rest as here.';
    const source = aside(entries[0]?.source ?? member);
    return [
      `    /** ${note}Read by ${aside(read)}.${state} In the source: ${source} */`,
      `    ${member}: ${value},`,
    ];
  });
  return [
    `// The members of ${name} (${component.origin.file.replace(/\s+/g, ' ')}) the compiler could not read from the source.`,
    `import type { ${name}Props } from './${name}';`,
    '',
    `export function use${name}(props: ${name}Props) {`,
    '  void props;',
    '  return {',
    ...lines,
    '  };',
    '}',
    '',
  ].join('\n');
}
