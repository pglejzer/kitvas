// The names a project's build gives its files without an import, read from the type files the build
// writes for TypeScript. They are read as text, so nothing of the build has to run.

import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';

/** What a name stands for; `from` is absolute with forward slashes, or the name of a package. */
export type GlobalName = { from: string; exported: string };

export type GlobalNames = {
  /** What scripts and templates read. */
  values: Map<string, GlobalName>;
  /** What templates draw. */
  components: Map<string, GlobalName>;
};

/** The folders such a file stands in, beside the project's own folder. */
const FOLDERS = ['src', 'types', '.nuxt'];

/** `typeof import('<module>')['<export>']`, or with a dot; as it is or in one type that wraps it. */
const EXPORT = String.raw`(?:[\w$]+<\s*)?typeof\s+import\(\s*['"]([^'"]+)['"]\s*\)\s*(?:\.\s*([\w$]+)|\[\s*['"]([\w$]+)['"]\s*\])`;
const CONSTANT = new RegExp(
  String.raw`(\bexport\s+(?:declare\s+)?)?\b(?:const|let|var)\s+([\w$]+)\s*:\s*${EXPORT}`,
  'g',
);
const COMPONENTS = /\binterface\s+_?GlobalComponents\b[^{]*\{([^}]*)\}/g;
const COMPONENT = new RegExp(String.raw`([\w$]+)['"]?\s*:\s*${EXPORT}`, 'g');

/** The folder of a package, by its path: what a build may write for the package's name. */
const PACKAGE = /\/node_modules\/((?:@[^/]+\/)?[^/]+)$/;

/** The type files right in `folder`, and with `deep` in the folders under it. */
function typeFilesIn(folder: string, deep: boolean): string[] {
  let entries: { name: string; isFile(): boolean; isDirectory(): boolean }[];
  try {
    entries = readdirSync(folder, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.flatMap((entry) => {
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) {
      return deep && entry.name !== 'node_modules' ? typeFilesIn(path, true) : [];
    }
    return entry.isFile() && entry.name.endsWith('.d.ts') ? [path] : [];
  });
}

/** The global names of the project folder `project` on disk; the first file by path keeps a name. */
export function readGlobalNames(project: string): GlobalNames {
  const root = project.split('\\').join('/');
  const files = [
    ...typeFilesIn(root, false),
    ...FOLDERS.flatMap((folder) => typeFilesIn(`${root}/${folder}`, true)),
  ].sort();
  const names: GlobalNames = { values: new Map(), components: new Map() };
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const take = (kind: keyof GlobalNames, name: string, module: string, exported: string) => {
      const path = module.startsWith('.') ? posix.join(posix.dirname(file), module) : module;
      const from = PACKAGE.exec(path)?.[1] ?? path;
      if (!names[kind].has(name)) names[kind].set(name, { from, exported });
    };
    for (const [, shared, name = '', from = '', dotted, member = ''] of text.matchAll(CONSTANT)) {
      const isComponent = shared !== undefined || from.endsWith('.vue');
      take(isComponent ? 'components' : 'values', name, from, dotted ?? member);
    }
    for (const [, body = ''] of text.matchAll(COMPONENTS)) {
      for (const [, name = '', from = '', dotted, member = ''] of body.matchAll(COMPONENT)) {
        take('components', name, from, dotted ?? member);
      }
    }
  }
  return names;
}
