// `components/<Name>.behaviour.ts`: a typed skeleton of the members the front end left open. The
// view reads each one from it, so the file is the whole of what is left to write by hand.

import type { IrComponent } from '../ir.ts';
import { callKey, callSets, openMembers } from './names.ts';

const aside = (text: string): string =>
  text.replace(/\s+/g, ' ').replaceAll('*/', '* /').slice(0, 100);

/**
 * The skeleton of a component's open members, below its first line (`SKELETON`, which the
 * description puts above it); null when it has none. A `measured` member starts at the value the
 * package's own render held in every example; a member the view calls returns it, and one it calls
 * with several sets of arguments returns the value held for each set, by its arguments.
 */
export function behaviourOf(
  component: IrComponent,
  measured: Record<string, unknown>,
): string | null {
  const members = openMembers(component);
  if (members.size === 0) return null;
  const name = component.name;
  const calls = callSets(component);
  const lines = [...members].flatMap(([member, { called, rest }]) => {
    const entries = component.open.filter((entry) => entry.name === member);
    const read = [...new Set(entries.map((entry) => `${entry.readBy} at ${entry.where}`))]
      .slice(0, 3)
      .join(', ');
    // Called with several sets of arguments, it holds a value for each set, under its call.
    const sets = calls.get(member) ?? [];
    const keys = sets.length > 1 ? sets.map((set) => callKey(member, set)) : [member];
    const held = keys.every((key) => Object.hasOwn(measured, key));
    const answers = Object.fromEntries(
      sets.map((set, index) => [JSON.stringify(set), measured[keys[index] ?? member]]),
    );
    const at = held ? JSON.stringify(keys.length > 1 ? answers : measured[member]) : undefined;
    const byArgs = `(${at} as Record<string, unknown>)[JSON.stringify(args)]`;
    // A state starts at its value at rest: the look is right, only how it changes is left to write.
    const value = !called
      ? `${at ?? (rest === undefined ? 'undefined' : JSON.stringify(rest))} as unknown`
      : at !== undefined && keys.length > 1
        ? `(...args: unknown[]): unknown => ${byArgs}`
        : `(..._args: unknown[]): unknown => ${at === undefined ? 'undefined' : `(${at})`}`;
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
