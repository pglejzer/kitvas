// A class with decorated fields as TypeScript writes it: made by an arrow function called at once,
// which first declares what the decorators fill, then returns the class. The readers of a module
// (`../read-package.ts`, `../carry/`) read a class where it is declared, so its text is given as one
// at the module's top.

import { pattern } from '../members.ts';

/** `let A = (() => { let …; return class A { … }; })();`: the name, the head, the class, its base. */
const WRAPPED =
  /^(?:let|const|var) ([\w$]+) = \(\(\) => \{\n([\s\S]*?)^ {2}return (class \1(?: extends ([\w$]+))? \{[\s\S]*?^ {2}\});\n\}\)\(\);/gm;
/** A name the head declares, with what it starts as. */
const HEAD_NAME = /^ {2}let ([\w$]+)(?: = (.*))?;$/gm;

/**
 * A module's text with each such class declared at its top, one level less deep: after what its
 * function declared, each name of it with the class's own after it (two classes of a module declare
 * the same), and extending the class its base's name there stood for.
 */
export const unwrapped = (text: string): string =>
  text.replace(WRAPPED, (_, name: string, head: string, own: string, base?: string) => {
    let made = `${head}${own}`.replace(/^ {2}/gm, () => '');
    for (const [, kept = '', value = ''] of head.matchAll(HEAD_NAME)) {
      if (kept === base) made = made.replace(`let ${kept} = ${value};\n`, () => '');
      const to = kept === base ? value : `${kept}_${name}`;
      made = made.replace(new RegExp(`(?<![\\w$.])${pattern(kept)}(?![\\w$])`, 'g'), () => to);
    }
    return made;
  });
