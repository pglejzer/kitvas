// The entry file of a project kit, written by kitvas from the catalog (never by the learner): one
// import per global style file, then one re-export per component, then one per helper, then one per
// addition of the project (C7). A built-in kit with additions gets the same file in its additions
// folder. Every string from kit.json is quoted with JSON.stringify; names are written bare only
// when they match a strict pattern.

import { isAdditionImport } from './additions.ts';
import { IDENTIFIER, type Kit } from './contract.ts';
import { componentKind, helperKind, styleKind, type TargetKind } from './sources.ts';

export const GENERATED_ENTRY = 'generated/kit.ts';

/** From `<workspace>/.kitvas/kits/<id>/generated/` back up to the folder kitvas runs in. */
const TO_PROJECT = '../../../../';

const HEADER =
  '// Written by kitvas from kit.json; do not edit. "kitvas kit verify" writes it again.';

/** From `generated/` up one folder, to the kit's own `components/`. */
const TO_KIT = '../';

/** From `generated/` to the root the kit's project paths start at: `root` of its source, or none. */
function toRoot({ source }: Kit): string {
  const root = 'root' in source ? source.root : undefined;
  if (root === undefined) return TO_PROJECT;
  return root.startsWith('.') ? `${TO_PROJECT}${root}/` : `${root}/`;
}

function quoted(kit: Kit, from: string, kind: TargetKind): string {
  if (kind === 'project') return JSON.stringify(`${toRoot(kit)}${from}`);
  return JSON.stringify(kind === 'kit' ? `${TO_KIT}${from}` : from);
}

/** The inside of `export { … }` that gives a component or a helper its catalog name. */
function exportClause(name: string, imported: Kit['helpers'][number]['import']): string {
  if (imported.default === true) return `default as ${name}`;
  const own = imported.name ?? name;
  if (own === name) return name;
  // A name that is not an identifier is still a valid export name as a string (ES2022).
  return `${IDENTIFIER.test(own) ? own : JSON.stringify(own)} as ${name}`;
}

/** The project's additions an entry re-exports after the kit's own components (C7). */
export type EntryAdditions = {
  /** Names of the kit's components that come from its additions, not from kit.json. */
  names: readonly string[];
  /** The kit's additions folder as an import path from the entry's folder, ending in `/`. */
  dir: string;
  /**
   * For a built-in kit: its own entry, absolute with forward slashes. The entry then re-exports all
   * of it (`export *`) in place of style imports and component lines, since only kitvas's
   * folder holds the kit and kitvas writes nothing there.
   */
  base?: string | undefined;
};

/**
 * The entry of a project kit, or of a built-in kit with additions. Line 1 says it is generated.
 * Then one `import "<style>";` per `runtime.styles.imports` entry: global styles come first, as in
 * an app's own entry, so the components' styles follow them in the bundle's CSS. Then one
 * `export { <import.name or default as Name> } from "<from>";` per component in catalog order.
 * A package specifier is written as it is; a project path is made relative to the kit's
 * `generated/` folder ("../../../../<path>", or through the `root` of the source). Imports that do not fit the kit's source and repeated
 * component names are left out (the source rules report them). Each helper follows the same way,
 * unless a component or an earlier helper has its name (`kitIssue.helperName`). The additions come
 * last, each from its own file under `additions.dir`, so a package is never touched.
 * A static member (`import.member`) follows the flat exports as `export const <Name> =
 * <Parent>$.<member>;`, after one import of its parent. `lines[componentName]` is that component's
 * 1-based line; a helper has none.
 */
export function generatedEntry(
  kit: Kit,
  additions?: EntryAdditions,
): { text: string; lines: Record<string, number> } {
  const out = [HEADER];
  const added = new Set(additions?.names ?? []);
  if (additions?.base !== undefined) {
    out.push(`export * from ${JSON.stringify(additions.base)};`);
  } else {
    for (const from of kit.runtime.styles.imports) {
      const kind = styleKind(kit, from);
      if (kind !== undefined) out.push(`import ${quoted(kit, from, kind)};`);
    }
  }
  const lines: Record<string, number> = {};
  type Member = { name: string; parent: string; member: string; from: string; kind: TargetKind };
  const members: Member[] = [];
  for (const component of kit.components) {
    if (added.has(component.name)) continue;
    const imported = component.import;
    const kind = componentKind(kit, imported.from);
    if (kind === undefined || Object.hasOwn(lines, component.name)) continue;
    if ('member' in imported) {
      // Written after the flat exports, where its line is set.
      members.push({ ...imported, name: component.name, parent: imported.name, kind });
      continue;
    }
    out.push(
      `export { ${exportClause(component.name, imported)} } from ${quoted(kit, imported.from, kind)};`,
    );
    lines[component.name] = out.length;
  }
  const parents = new Set<string>();
  for (const { name, parent, member, from, kind } of members) {
    if (Object.hasOwn(lines, name)) continue;
    const key = `${from}\0${parent}`;
    if (!parents.has(key)) {
      parents.add(key);
      out.push(`import { ${parent} as ${parent}$ } from ${quoted(kit, from, kind)};`);
    }
    out.push(`export const ${name} = ${parent}$.${member};`);
    lines[name] = out.length;
  }
  const taken = new Set(kit.components.map((component) => component.name));
  for (const helper of kit.helpers) {
    const kind = helperKind(kit, helper.import.from);
    if (kind === undefined || taken.has(helper.name)) continue;
    taken.add(helper.name);
    out.push(
      `export { ${exportClause(helper.name, helper.import)} } from ${quoted(kit, helper.import.from, kind)};`,
    );
  }
  for (const component of kit.components) {
    const imported = component.import;
    if (!added.has(component.name) || Object.hasOwn(lines, component.name)) continue;
    if (additions === undefined || 'member' in imported || !isAdditionImport(imported.from))
      continue;
    out.push(
      `export { ${exportClause(component.name, imported)} } from ${JSON.stringify(`${additions.dir}${imported.from}`)};`,
    );
    lines[component.name] = out.length;
  }
  return { text: `${out.join('\n')}\n`, lines };
}
