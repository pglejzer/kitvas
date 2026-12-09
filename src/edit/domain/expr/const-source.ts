// The value a `className` name reads: `className={cls}` where `cls` is a `const` of the same
// function or file (ADR 0060). Only a `const` counts; a `let`, a parameter, an import or an unknown
// name gives `null`. Pure: it reads tokens and evaluates nothing.

import { statementsIn } from '../carry/statements.ts';
import { charAt, regionsTo } from '../list/path.ts';
import { declarationOf } from '../list/scope.ts';

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/**
 * The code a `const` holds, when the `className` expression `source` is that one name read by the
 * element whose `<` is at `at`; `null` when it is not a name bound to a `const`.
 */
export function constSource(text: string, at: number, source: string): string | null {
  const name = source.trim();
  if (!IDENTIFIER.test(name)) return null;
  const declared = declarationOf(regionsTo(text, at), name, at);
  if (declared?.binding.kind !== 'const') return null;
  const { reader } = declared.binding;
  const decl = reader.tokens.findIndex((token) => token.start === declared.at);
  const statement = statementsIn(reader, decl, reader.tokens.length)[0];
  if (statement === undefined) return null;
  let equals = decl + 2;
  while (equals < statement.last && charAt(reader, equals) !== '=') equals += 1;
  const last = charAt(reader, statement.last) === ';' ? statement.last - 1 : statement.last;
  const first = reader.tokens[equals + 1];
  const end = reader.tokens[last];
  return first === undefined || end === undefined || last <= equals
    ? null
    : reader.text.slice(first.start, end.end);
}
