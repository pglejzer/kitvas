// The ds check of a draft's code: imports come from the kit, controls are the kit's components,
// and a section never imports a style file (the entry `index.scss` includes it already).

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

/** `import [type] [clause from] 'source'` at the start of a line. */
const IMPORT = /^[ \t]*import\s+(type\s+)?(?:([\w$*{}\s,]+?)\s+from\s+)?['"]([^'"]+)['"]/gm;

/** Plain elements that a kit component of the category replaces. */
const CONTROLS: Record<string, string> = {
  button: 'action',
  input: 'input',
  select: 'input',
  textarea: 'input',
  dialog: 'overlay',
};

const allowed = (source: string, iconPackage: string | null): boolean =>
  source === '@kit' ||
  source === 'react' ||
  source === iconPackage ||
  source.startsWith('./') ||
  source.startsWith('../');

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
  for (const match of masked(text, true).matchAll(IMPORT)) {
    const start = match.index ?? 0;
    const end = start + match[0].length - 1;
    const source = text.slice(end - (match[3] ?? '').length, end);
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
