// Use cases: take the picked final of a craft draft into the project's additions layer (ADR 0046),
// or write its files to a folder. The draft is read through `deps.picked`, so the kit module stays
// free of the drafts module.

import { KitvasError, type Translate } from '../../shared/index.ts';
import { CATEGORIES, type KitComponent } from '../domain/contract.ts';

type KitCategory = (typeof CATEGORIES)[number];

import type { KitWriter } from '../ports/kit-writer.ts';

/** The picked sketch of a craft draft, as `pickedFinal` of the drafts module answers it. */
export type CraftPicked = {
  kit: string;
  subject: 'component' | 'icon' | 'logo';
  name: string;
  description: string;
  text: string;
};

export type CraftDeps = {
  writer: KitWriter;
  /** Throws DRAFT_KIND for a draft that is not craft, SKETCH_NOT_PICKED when nothing is picked. */
  picked(slug: string): CraftPicked;
  t: Translate;
};

export type CraftAdded = { kit: string; name: string; files: string[] };

type Prop = KitComponent['props'][number];
type PropType = Prop['type'];

const invalid = (name: string): KitvasError =>
  new KitvasError('ADDITION_INVALID', { name, detail: 'export' });

/** The first exported component of a sketch file. */
const EXPORTED = /export\s+(?:default\s+)?(?:function|const)\s+([A-Z][A-Za-z0-9]*)/;

/**
 * The sketch with its component renamed to `name`, as a named export. Every identifier that is
 * the old name, or the old name followed by a capital letter (`<Old>Props`), takes the new name;
 * a name that holds the old one in its middle is left alone.
 */
export function renameExport(text: string, name: string): string {
  const old = EXPORTED.exec(text)?.[1];
  if (old === undefined) throw invalid(name);
  const renamed =
    old === name ? text : text.replace(new RegExp(`\\b${old}(?![a-z0-9_$])`, 'g'), () => name);
  return renamed.replace(/export\s+default\s+(function|const)\s/, 'export $1 ');
}

/** The first comment of a file that starts a line: a run of `//` lines, or one block comment. */
const FIRST_COMMENT = /^[ \t]*(?:\/\/[^\n]*(?:\n|$))+|^[ \t]*\/\*[\s\S]*?\*\/[ \t]*(?:\n|$)/m;

/**
 * The file's first comment, when it speaks of a sketch, replaced by one line with the final's
 * description. Any other first comment, and every other comment, stays as it is.
 */
export function describeFile(text: string, description: string): string {
  const comment = FIRST_COMMENT.exec(text)?.[0];
  if (comment === undefined || !/\bsketch/i.test(comment)) return text;
  const summary = description.replace(/\s+/g, ' ').trim();
  return text.replace(comment, () => (summary === '' ? '' : `// ${summary}\n`));
}

function propType(type: string): Pick<Prop, 'type' | 'values'> {
  const literals = /^(?:(?:'[^']*'|"[^"]*")\s*\|\s*)*(?:'[^']*'|"[^"]*")$/.test(type);
  if (literals) {
    const values = [...type.matchAll(/'([^']*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2] ?? '');
    return { type: 'enum', values };
  }
  const simple: Record<string, PropType> = {
    boolean: 'boolean',
    string: 'string',
    number: 'number',
    ReactNode: 'node',
    'React.ReactNode': 'node',
    ReactElement: 'element',
    'React.ReactElement': 'element',
  };
  const known = simple[type];
  if (known) return { type: known };
  return { type: type.includes('=>') ? 'callback' : 'object' };
}

/** A comment, a string or an arrow whole, else one character. */
const TYPE_TOKEN = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|(['"`])(?:\\[\s\S]|(?!\1)[^\\])*\1|=>|[\s\S]/g;

/**
 * The texts of the members between the brace that starts `text` and the one that closes it,
 * comments left out. Brackets are counted, so what stands inside them ends no member; the `>` of
 * an arrow closes nothing.
 */
function membersOf(text: string): string[] {
  let depth = 0;
  let body = '';
  for (const [token] of text.matchAll(TYPE_TOKEN)) {
    if (token.startsWith('//') || token.startsWith('/*')) continue;
    if ('{([<'.includes(token)) depth += 1;
    else if ('})]>'.includes(token)) depth -= 1;
    if (depth === 0) break;
    if (depth === 1 && (token === ';' || token === ',')) body += '\0';
    else body += depth > 1 && token === '\n' ? ' ' : token;
  }
  // A line end ends a member too, unless its type goes on: a union or an arrow over more lines.
  return body.slice(1).split(/\0|(?<!(?:[:|&]|=>)\s*)\n(?!\s*[|&])/);
}

/** The members of the exported props type (`interface XProps { … }` or `type XProps = { … }`). */
export function propsOf(text: string): Prop[] {
  const head = /(?:interface\s+\w*Props[^{]*|type\s+\w*Props\s*=\s*)(?=\{)/.exec(text);
  if (head === null) return [];
  return membersOf(text.slice(head.index + head[0].length)).flatMap((member) => {
    const [, name, optional, type = ''] =
      /^\s*([A-Za-z_]\w*)(\?)?\s*:([\s\S]+)$/.exec(member) ?? [];
    if (name === undefined) return [];
    const facts = propType(type.trim().replace(/^\|\s*/, ''));
    return [{ name, ...facts, ...(optional === undefined ? { required: true } : {}) }];
  });
}

/** Props of an icon or a logo are fixed, whatever the sketch declares. */
function fixedProps(subject: CraftPicked['subject']): Prop[] {
  const size: Prop = { name: 'size', type: 'number', default: subject === 'icon' ? 24 : 32 };
  const title: Prop = { name: 'title', type: 'string' };
  if (subject === 'icon') return [size, title];
  const tone: Prop = { name: 'tone', type: 'enum', values: ['colour', 'mono'], default: 'colour' };
  return [size, title, tone];
}

/** One example: icons and logos by their fixed props, a component with its required props filled. */
function exampleOf(name: string, subject: CraftPicked['subject'], props: Prop[]): string {
  if (subject === 'icon') return `<${name} size={24} />`;
  if (subject === 'logo') return `<${name} size={32} tone="mono" />`;
  const attrs = props.flatMap((prop) => {
    if (prop.required !== true) return [];
    if (prop.type === 'enum' && prop.values?.[0] !== undefined)
      return [`${prop.name}="${prop.values[0]}"`];
    if (prop.type === 'string') return [`${prop.name}="Text"`];
    if (prop.type === 'number') return [`${prop.name}={1}`];
    return [];
  });
  return `<${name}${attrs.map((attr) => ` ${attr}`).join('')} />`;
}

/** `--category`: one of the kit contract's categories; display when absent. */
export function categoryOf(value: string | undefined): KitCategory {
  if (value === undefined) return 'display';
  const found = CATEGORIES.find((category) => category === value);
  if (found === undefined) throw new KitvasError('USAGE', { detail: `--category ${value}` });
  return found;
}

/** The catalog entry of the final, in the kit contract's component shape. */
export function craftEntry(final: CraftPicked, chosen: KitCategory = 'display'): KitComponent {
  const { name, subject } = final;
  const category: KitCategory =
    subject === 'icon' ? 'icon' : subject === 'logo' ? 'display' : chosen;
  const props = subject === 'component' ? propsOf(final.text) : fixedProps(subject);
  return {
    name,
    category,
    description: final.description,
    import: { from: `components/${name}`, name },
    parts: [],
    styling: [],
    props,
    state: [],
    examples: [{ title: 'Default', code: exampleOf(name, subject, props), imports: [name] }],
    a11y: [],
    deprecated: false,
  };
}

/** The final's component file, named by the craft draft. */
const componentFile = (final: CraftPicked): { path: string; text: string } => ({
  path: `components/${final.name}.tsx`,
  text: describeFile(renameExport(final.text, final.name), final.description),
});

/**
 * Adds the final to the project's additions of the draft's kit, or of `kit` when it is given. A name
 * the kit already has is `ADDITION_EXISTS`, a kit it does not know `KIT_NOT_FOUND`; `replace`
 * overwrites an earlier addition only (the writer decides).
 */
export function addCraft(
  deps: CraftDeps,
  slug: string,
  options: { replace: boolean; category?: string | undefined; kit?: string | undefined },
): CraftAdded {
  const final = deps.picked(slug);
  const file = componentFile(final);
  const category = categoryOf(options.category);
  const kit = options.kit ?? final.kit;
  deps.writer.writeAddition(kit, craftEntry(final, category), [file], options.replace);
  return { kit, name: final.name, files: [file.path] };
}

/**
 * Writes the final's component file, a short README and the SVG files `svgs` (drawn by the caller:
 * nothing here renders markup without a browser; none for a component) into `dir`, in one call. A
 * sketch is one TSX file and nothing else, so there are no styles to carry.
 */
export function exportCraft(
  deps: CraftDeps,
  slug: string,
  dir: string,
  svgs: { path: string; text: string }[],
): { files: string[] } {
  const final = deps.picked(slug);
  const component = componentFile(final);
  const file = { path: `${final.name}.tsx`, text: component.text };
  const readmeText = deps.t('craft.export.readme', {
    name: final.name,
    description: final.description,
    file: file.path,
  });
  const names = svgs.map((svg) => svg.path);
  const svgLine = deps.t('craft.export.readmeSvg', { files: names.join(', ') });
  const readme = {
    path: 'README.md',
    text: svgs.length === 0 ? readmeText : `${readmeText}\n${svgLine}`,
  };
  deps.writer.exportFiles(dir, [file, readme, ...svgs]);
  return { files: [file.path, readme.path, ...names] };
}
