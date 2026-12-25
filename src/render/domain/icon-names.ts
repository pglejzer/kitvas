// Which names a module of a draft takes from the kit's icon module, so the vendor part holds only
// those (ADR 0186). The code is esbuild's print of the file: types and unused imports are gone,
// strings are in double quotes and a named import is one statement from the start of a line.

const NAMED = /^(?:import|export) \{([^{}"]*)\} from ("[^"\n]*");$/gm;

/** `[]` when `code` does not take from `module`; null when it takes it other than by names. */
export function iconNames(code: string, module: string): string[] | null {
  const quoted = JSON.stringify(module);
  const imports = [...code.matchAll(NAMED)].filter((match) => match[2] === quoted);
  const stands = code.split(quoted).length + code.split(`\`${module}\``).length - 2;
  if (stands > imports.length) return null;
  return imports.flatMap((match) =>
    (match[1] ?? '')
      .split(',')
      .map((item) => item.trim().split(' as ')[0] ?? '')
      .filter((name) => name !== ''),
  );
}
