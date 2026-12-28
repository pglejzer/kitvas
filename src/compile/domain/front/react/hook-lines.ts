// An example's hook calls as the leading lines of its function: React calls a hook at the top of a
// component, never inside its JSX. The compiler keeps the calls inline and lifts them only where an
// example is written to kit.json.

import { HOOK_NAME } from './component.ts';

/** JavaScript's words that cannot name a constant or a parameter. */
export const RESERVED = [
  'await break case catch class const continue debugger default delete do else enum export extends',
  'false finally for function if implements import in instanceof interface let new null package',
  'private protected public return static super switch this throw true try typeof var void while',
  'with yield',
].flatMap((line) => line.split(' '));

/** Where the call whose arguments start at `start` ends, after its closing parenthesis. */
function endOfCall(code: string, start: number): number {
  let at = start;
  for (let depth = 1; depth > 0 && at < code.length; at++) {
    if (code[at] === '(') depth++;
    if (code[at] === ')') depth--;
  }
  return at;
}

/**
 * The example with each hook call as a leading line `const <name> = <call>;`, in order, and its name
 * where the call stood: the hook's name without `use`, with the next number for a second call and
 * for a name `imports` holds or JavaScript reserves.
 */
export function liftHooks(code: string, imports: string[]): string {
  const taken = new Set([...imports, ...RESERVED]);
  let lines = '';
  let rest = '';
  let from = 0;
  for (const { 0: head, 1: hook = '', index } of code.matchAll(/(?<![\w$.])([\w$]+)\(/g)) {
    // A call inside the arguments of a lifted one went with it.
    if (!HOOK_NAME.test(hook) || index < from) continue;
    const base = hook.charAt(3).toLowerCase() + hook.slice(4);
    let name = base;
    for (let count = 2; taken.has(name); count++) name = `${base}${count}`;
    taken.add(name);
    const end = endOfCall(code, index + head.length);
    lines += `const ${name} = ${code.slice(index, end)};\n`;
    rest += code.slice(from, index) + name;
    from = end;
  }
  return lines + rest + code.slice(from);
}
