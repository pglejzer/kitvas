// The ds check of a draft's code: imports come from the kit, controls are the kit's components,
// a section never imports a style file (the entry `index.scss` includes it already), and no module
// is named outside the draft.

import { posix } from 'node:path';
import { IMPORT_LINE } from '../../../shared/index.ts';
import type { RawFinding } from '../findings/finding.ts';
import type { IdEntry } from './ids.ts';
import { masked, placeOf } from './source-rules.ts';

export type ImportInput = {
  /** Path inside the draft version: `src/tsx/sections/Hero.tsx`. */
  file: string;
  text: string;
  /** Names of the kit's catalog components. */
  components: ReadonlySet<string>;
  /** Names of the kit's helpers, which `@kit` re-exports beside the components. */
  helpers?: ReadonlySet<string> | undefined;
  /** The module the kit's icons are imported from by name (`iconPackageOf`); null for none. */
  iconPackage: string | null;
};

export type ControlInput = { ids: IdEntry[]; catalog: { name: string; category: string }[] };

/** Plain elements that a kit component of the category replaces. */
const CONTROLS: Record<string, string> = {
  button: 'action',
  input: 'input',
  select: 'input',
  textarea: 'input',
  dialog: 'overlay',
};

/** A module named by a path from its file's folder. */
const RELATIVE = /^\.\.?(?:\/|$)/;

const allowed = (source: string, iconPackage: string | null): boolean =>
  source === '@kit' || source === 'react' || source === iconPackage || RELATIVE.test(source);

/**
 * Whether `name`, written in `file`, can lead outside the draft: a full path, a drive, a share or
 * any backslash (an escape spells any of them), or a path that climbs out of `src/`.
 */
function leaves(file: string, name: string): boolean {
  if (name.includes('\\') || /^(?:\/|[A-Za-z]:)/.test(name)) return true;
  // A package name that climbs (`a/../../x`) is resolved as a path too.
  if (!RELATIVE.test(name)) return name.split('/').includes('..');
  const to = posix.join(posix.dirname(file), name);
  return to !== 'src' && !to.startsWith('src/');
}

/** What may stand between a keyword and the module's name: space and comments, as `tsc` reads them. */
const GAP = String.raw`(?:[\s\u0085\u200b]|\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\/|\/\/[^\n\r\u2028\u2029]*[\n\r\u2028\u2029])*`;
const QUOTED = [
  String.raw`'((?:\\[\s\S]|[^'\\\n])*)'`,
  String.raw`"((?:\\[\s\S]|[^"\\\n])*)"`,
  String.raw`\x60((?:\\[\s\S]|[^\x60\\])*)\x60`,
].join('|');
/**
 * A module the code names: after `from`, `import`, `import(`, `require(` or `module`, in any
 * quotes. Read on the text itself, comments skipped by the pattern: `masked` can take a regular
 * expression or a quote in JSX for a comment or a string, and would hide a name `tsc` still opens.
 */
const NAMED = new RegExp(
  String.raw`\b(?:from|module|import(?:${GAP}\()?|require${GAP}\()${GAP}(?:${QUOTED})`,
  'g',
);
/** The two comments by which a file names a module or a file to `tsc`. */
const DIRECTIVE = /\/\/\/[^\S\n]*<reference\b[^\n]*|@jsxImportSource[^\S\n]+\S+/gi;

/** A draft's own style file: the entry `index.scss` includes every one with `@use`. */
const STYLE_FILE = /\.(?:s[ac]ss|css)(?:\?.*)?$/i;

function dsFinding(
  file: string,
  place: { line: number; column: number },
  rule: string,
  severity: RawFinding['severity'],
  message: RawFinding['message'],
  hint: string,
  element: string | null = null,
): RawFinding {
  return {
    check: 'ds',
    rule,
    severity,
    file,
    line: place.line,
    column: place.column,
    element,
    message,
    hint: { key: hint, params: {} },
    states: [],
    widths: [],
  };
}

/**
 * The modules a file names outside the draft, and its comments that name one. `tsc` resolves them
 * itself, a type import too, and on Windows a share it opens signs the person in there.
 */
export function outsideImports({ file, text }: { file: string; text: string }): RawFinding[] {
  const named: { at: number; source: string }[] = [];
  for (const match of text.matchAll(NAMED)) {
    const name = match[1] ?? match[2] ?? match[3] ?? '';
    if (leaves(file, name)) {
      named.push({ at: match.index + match[0].length - name.length - 1, source: name });
    }
  }
  for (const match of text.matchAll(DIRECTIVE)) {
    named.push({ at: match.index, source: match[0].trimEnd() });
  }
  return named.map(({ at, source }) =>
    dsFinding(
      file,
      placeOf(text, at),
      'ds/foreign-import',
      'fix',
      { key: 'checkRule.foreignImport', params: { source } },
      'checkHint.foreignImport',
    ),
  );
}

/** Imports of packages the draft may not use, style files and names the kit lacks. */
export function importFindings({
  file,
  text,
  components,
  helpers,
  iconPackage,
}: ImportInput): RawFinding[] {
  const findings: RawFinding[] = [];
  // Lines of a comment or a string (a code sample) are no imports; the masked text has the same
  // offsets, with the strings blank, so each source is read back from the text itself.
  for (const match of masked(text, true).matchAll(IMPORT_LINE)) {
    const start = match.index ?? 0;
    const end = start + match[0].length - 1;
    const source = text.slice(end - (match[3] ?? '').length, end);
    // `outsideImports` reports it, and once is enough.
    if (leaves(file, source)) continue;
    if (!allowed(source, iconPackage)) {
      findings.push(
        dsFinding(
          file,
          placeOf(text, start + match[0].indexOf('import')),
          'ds/foreign-import',
          'fix',
          { key: 'checkRule.foreignImport', params: { source } },
          'checkHint.foreignImport',
        ),
      );
      continue;
    }
    if (STYLE_FILE.test(source)) {
      findings.push(
        dsFinding(
          file,
          placeOf(text, start + match[0].indexOf('import')),
          'ds/style-import',
          'fix',
          { key: 'checkRule.styleImport', params: { source } },
          'checkHint.styleImport',
        ),
      );
      continue;
    }
    const clause = match[2] ?? '';
    if (source !== '@kit' || match[1] || !clause) continue;
    const braces = /\{([^}]*)\}/.exec(clause);
    if (!braces) continue;
    let offset = start + match[0].indexOf(clause) + braces.index + 1;
    for (const part of (braces[1] ?? '').split(',')) {
      const spec = part.trim();
      const at = offset + part.indexOf(spec);
      offset += part.length + 1;
      if (!spec || spec.startsWith('type ')) continue;
      const name = spec.split(/\s+as\s+/)[0] ?? '';
      if (components.has(name) || helpers?.has(name)) continue;
      findings.push(
        dsFinding(
          file,
          placeOf(text, at),
          'ds/not-in-catalog',
          'fix',
          { key: 'checkRule.notInCatalog', params: { name } },
          'checkHint.notInCatalog',
        ),
      );
    }
  }
  return findings;
}

export function rawControlFindings({ ids, catalog }: ControlInput): RawFinding[] {
  const findings: RawFinding[] = [];
  for (const entry of ids) {
    const category = Object.hasOwn(CONTROLS, entry.tag) ? CONTROLS[entry.tag] : undefined;
    if (!category) continue;
    const components = catalog
      .filter((component) => component.category === category)
      .map((component) => component.name);
    if (components.length === 0) continue;
    findings.push(
      dsFinding(
        entry.file,
        { line: entry.line, column: entry.column },
        'ds/raw-control',
        'review',
        {
          key: 'checkRule.rawControl',
          params: { tag: entry.tag, components: components.join(', ') },
        },
        'checkHint.rawControl',
        entry.id,
      ),
    );
  }
  return findings;
}
