// A compiled package as a kit keeps it (ADR 0112): each component's kit.json entry, the views that
// do not parse left out with every component that draws them, and the kit's style lists with the
// compiled sheets in place of the older ones.

import type { Compiled, CompiledComponent, DescribedComponent } from '../../compile/index.ts';
import { isRecord } from '../../shared/index.ts';
import { exampleKey, type KitComponent } from './contract.ts';

/** A component left out of the kit, and why, in one line. */
export type Failed = { name: string; why: string };

/** A compiled package without the components whose view, or a view they draw, does not parse. */
export type Dropped = Compiled & { failed: Failed[] };

/** The same with the absolute folder of the installed package, which may sit above the project. */
export type KitCompiled = Dropped & { dir: string };

type Category = KitComponent['category'];

/** A kit component's name; a class named otherwise (`ɵAcmeInternal`) gets no entry. */
const KIT_NAME = /^[A-Z][A-Za-z0-9]*$/;

/** The shared sheets' folder in the kit. */
const COMPILED_SHEETS = 'styles/compiled/';

type CategoryRule = { category: Category; tags?: string[]; controls?: string[]; roles: string[] };

/** The first rule a component matches gives its category: its host tags, fields it draws, its role. */
const CATEGORY_RULES: CategoryRule[] = [
  { category: 'action', tags: ['button', 'a'], roles: ['button', 'link'] },
  {
    category: 'input',
    controls: ['input', 'select', 'textarea'],
    roles: [
      'checkbox',
      'radio',
      'switch',
      'slider',
      'combobox',
      'listbox',
      'textbox',
      'spinbutton',
    ],
  },
  { category: 'overlay', tags: ['dialog'], roles: ['dialog', 'alertdialog', 'menu', 'tooltip'] },
  {
    category: 'navigation',
    tags: ['nav'],
    roles: ['navigation', 'tablist', 'tab', 'menubar', 'tree'],
  },
  { category: 'feedback', tags: ['progress'], roles: ['alert', 'status', 'progressbar'] },
  {
    category: 'typography',
    tags: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'blockquote'],
    roles: [],
  },
];

/** A component its package offers under a kit component's name: counted, and given an entry. */
export const isPublic = (one: CompiledComponent): boolean =>
  one.exported && KIT_NAME.test(one.name);

/** The component a kit file is of: `Button` for `components/Button.tsx`, `originals/Button.1.html`. */
export const fileOwner = (path: string): string | undefined =>
  /^(?:components|originals)\/([^./]+)\./.exec(path)?.[1];

/**
 * The marker the compiler's values skeleton writes for a member not filled yet: an object whose one
 * key is `$fill`. Any other JSON, `null` too, is the member's value.
 */
export const isFillMarker = (value: unknown): boolean =>
  isRecord(value) && Object.keys(value).length === 1 && Object.hasOwn(value, '$fill');

/**
 * A values file's members and how many of them still hold the fill marker; undefined when its text
 * is no values file (`{ "<example>": { "<member>": <value> } }`).
 */
export function valueCounts(text: string): { members: number; open: number } | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isRecord(parsed)) return undefined;
  const values: unknown[] = [];
  for (const members of Object.values(parsed)) {
    if (!isRecord(members)) return undefined;
    values.push(...Object.values(members));
  }
  return { members: values.length, open: values.filter(isFillMarker).length };
}

const ruleOf = (tags: string[], controls: string[], role: string | null): Category | undefined =>
  CATEGORY_RULES.find(
    (each) =>
      tags.some((tag) => each.tags?.includes(tag)) ||
      controls.some((tag) => each.controls?.includes(tag)) ||
      (role !== null && each.roles.includes(role)),
  )?.category;

export const categoryOf = (one: Pick<CompiledComponent, 'host' | 'controls'>): Category =>
  ruleOf(one.host.tags, one.controls, one.host.role) ?? 'display';

/**
 * The category a drawn component names: its first element's tag and role decide, else a field among
 * its host elements; undefined when neither names one (`categoryOf` answers `display` for that).
 */
export const drawnCategory = (
  tag: string | undefined,
  role: string | undefined,
  hosts: string[],
): Category | undefined =>
  ruleOf(tag === undefined ? [] : [tag], [], role ?? null) ?? ruleOf([], hosts, null);

/**
 * What the drawing of a component adds to its entry: the category its types left open, and what
 * every button takes where it is one.
 */
export function drawnFields(
  one: DescribedComponent,
  entry: Record<string, unknown>,
  look: { tag: string | undefined; role: string | undefined; hosts: string[] } | undefined,
): { category?: Category; props?: unknown[] } {
  if (look === undefined) return {};
  const isOpen = one.open.includes('category') && entry.category === 'display';
  const category = isOpen ? drawnCategory(look.tag, look.role, look.hosts) : undefined;
  const more = look.tag === 'button' ? (one.asButton ?? []) : [];
  const props = Array.isArray(entry.props) ? entry.props : [];
  const names = new Set(props.map((prop) => (isRecord(prop) ? prop.name : prop)));
  const added = more.filter(({ name }) => !names.has(name));
  return {
    ...(category === undefined ? {} : { category }),
    ...(added.length === 0 ? {} : { props: [...props, ...added] }),
  };
}

/**
 * The kit.json entry of a compiled component; undefined for one its package does not export, one
 * named as no kit component is, and one that is not compiled. `kitFolder` is the kit folder as a
 * path from the project's root (`.kitvas/kits/<id>`).
 */
export function compiledEntry(
  compiled: Compiled,
  one: CompiledComponent,
  kitFolder: string,
): KitComponent | undefined {
  if (!isPublic(one) || one.state === 'not-compiled') return undefined;
  const sheetOf = new Map(compiled.components.map((each) => [each.name, each.sheet]));
  // Its own, the used ones, then those that style what its originals draw.
  const sheets = [
    one.sheet,
    ...[...one.uses, ...one.styledBy].map((name) => sheetOf.get(name) ?? null),
  ].filter((sheet): sheet is string => sheet !== null);
  const { package: name, version } = compiled.source;
  return {
    name: one.name,
    category: categoryOf(one),
    description: `Compiled from \`${one.selector}\` of ${name} ${version}.`,
    import: { from: `components/${one.name}`, name: one.name },
    parts: [],
    styling: ['className'],
    props: one.props,
    state: one.pairs.map((pair) => ({ value: pair.value, onChange: pair.onChange })),
    examples: one.examples.map((each, index) => ({
      title: each.title,
      code: each.code,
      imports: each.imports,
      // An example still waiting for its open values has no original yet.
      ...(each.original === null
        ? {}
        : { original: `originals/${exampleKey(one.name, index)}.html` }),
    })),
    a11y: [],
    deprecated: false,
    project: {
      package: name,
      name: one.selector,
      // The contract holds 12 style files for a component.
      styles: [...new Set(sheets)].slice(0, 12).map((sheet) => `${kitFolder}/${sheet}`),
      scoped: one.scoped,
    },
  };
}

/** The names a behaviour file returns: its lines `    <name>: …` at the skeleton's indent. */
export const memberNames = (text: string): string[] =>
  [...text.matchAll(/^ {4}([A-Za-z_$][\w$]*): /gm)].map((match) => match[1] ?? '');

/**
 * The fresh values skeleton with the value the file on disk gives each member it names; a member
 * or an example the skeleton does not name is read by nothing and is left out. The file on disk is
 * never changed: this is how a brief reads it.
 */
export function filledFrom(fresh: string, disk: string): string {
  let a: unknown;
  let b: unknown;
  try {
    a = JSON.parse(fresh);
    b = JSON.parse(disk);
  } catch {
    return disk;
  }
  if (!isRecord(a) || !isRecord(b)) return disk;
  const merged: Record<string, unknown> = {};
  for (const [title, members] of Object.entries(a)) {
    if (!isRecord(members)) continue;
    const have = isRecord(b[title]) ? b[title] : {};
    merged[title] = Object.fromEntries(
      Object.entries(members).map(([name, marker]) => [
        name,
        Object.hasOwn(have, name) ? have[name] : marker,
      ]),
    );
  }
  return JSON.stringify(merged, null, 2);
}

const firstLine = (text: string): string => text.split('\n')[0]?.trim() ?? '';

/**
 * Leaves out each component whose view does not parse (`broken`: its name and the parse error) and
 * every component that draws one of them, however far down: no entry and no file of theirs stays.
 */
export function dropFailed(compiled: Compiled, broken: ReadonlyMap<string, string>): Dropped {
  // Each left-out component and the broken view that takes it out.
  const cause = new Map([...broken.keys()].map((name) => [name, name]));
  for (let grew = true; grew; ) {
    grew = false;
    for (const one of compiled.components) {
      const used = one.uses.find((name) => cause.has(name));
      if (cause.has(one.name) || used === undefined) continue;
      cause.set(one.name, cause.get(used) ?? used);
      grew = true;
    }
  }
  const failed = compiled.components.flatMap((one): Failed[] => {
    const root = cause.get(one.name);
    if (root === undefined) return [];
    const error = firstLine(broken.get(root) ?? '');
    const why =
      root === one.name
        ? `its view does not parse: ${error}`
        : `it draws ${root}, whose view does not parse: ${error}`;
    return [{ name: one.name, why }];
  });
  return {
    ...compiled,
    components: compiled.components.filter((one) => !cause.has(one.name)),
    files: compiled.files.filter((file) => !cause.has(fileOwner(file.path) ?? '')),
    failed,
  };
}

/**
 * The kit's `runtime.styles.files` and `source.styles` with the compiled sheets: every entry not
 * under `styles/compiled/` keeps its place, then the sheets follow, older compiled ones gone.
 */
export function styleLists(
  lists: { files: string[]; styles: string[] },
  sheets: string[],
  kitFolder: string,
): { files: string[]; styles: string[] } {
  const inFolder = `${kitFolder}/${COMPILED_SHEETS}`;
  return {
    files: [...lists.files.filter((file) => !file.startsWith(COMPILED_SHEETS)), ...sheets],
    styles: [
      ...lists.styles.filter((style) => !style.startsWith(inFolder)),
      ...sheets.map((sheet) => `${kitFolder}/${sheet}`),
    ],
  };
}
