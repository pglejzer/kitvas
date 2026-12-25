// Where a project kit's imports point: package specifiers or paths inside the person's project.
// Pure rules shared by the kit checks, the generated entry and the builds, so all of them read a
// target the same way.

import { isRecord } from '../../shared/index.ts';
import { IDENTIFIER, KIT_PATH, type Kit, PACKAGE_SPECIFIER, PROJECT_PATH } from './contract.ts';
import type { KitIssue } from './issues.ts';

/** A JSX prop name: a JavaScript name, or words joined by `-` (`data-theme`, `aria-label`). */
const PROP_NAME = /^[A-Za-z_$][A-Za-z0-9_$]*(?:-[A-Za-z0-9_$]+)*$/;

/** `kit`: a file of the written kit's own `components/` folder. */
export type TargetKind = 'package' | 'project' | 'kit';

/** `@acme/ui/Button` -> `@acme/ui`, `tiny-lib/lite` -> `tiny-lib`. */
export function packageOf(specifier: string): string {
  return specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');
}

/** The folder of a source as a person reads it: from the folder kitvas runs in, or absolute. */
export const sourceFolder = (source: { root?: string | undefined; path: string }): string =>
  source.root === undefined ? source.path : `${source.root}/${source.path}`;

/** The two packages a build supplies from kitvas's own copies when the project has none. */
export const REACT_PACKAGES: readonly string[] = ['react', 'react-dom'];

/** A project's own folder is styled with the project's Tailwind; a package only when it depends on Tailwind. */
export function usesProjectTailwind(
  source: { type: 'npm'; package: string } | { type: 'repo' },
  dependenciesOf: (name: string) => readonly string[],
): boolean {
  return source.type === 'repo' || dependenciesOf(source.package).includes('tailwindcss');
}

/** A bare specifier a carried file imports from, as `kit compile` writes the line. */
const CARRIED_IMPORT = /^import [^'"]*from '([^.'][^']*)';$/gm;

/**
 * The packages the carried files of a compiled kit import (`components/carried/`), each with the
 * version `versionOf` finds installed; one not installed is left out. Sorted by name.
 */
export function carriedPackages(
  files: readonly { path: string; text: string }[],
  versionOf: (name: string) => string | undefined,
): { name: string; version: string }[] {
  const names = new Set(
    files
      .filter((file) => file.path.startsWith('components/carried/'))
      .flatMap((file) =>
        [...file.text.matchAll(CARRIED_IMPORT)].map(([, spec = '']) => packageOf(spec)),
      ),
  );
  return [...names].sort().flatMap((name) => {
    const version = versionOf(name);
    return version === undefined ? [] : [{ name, version }];
  });
}

/** The kit's `runtime.packages` with each of `found` it does not name yet, after its own. */
export function withPackages(existing: unknown, found: { name: string }[]): unknown {
  if (found.length === 0) return existing;
  const list = Array.isArray(existing) ? existing : [];
  const named = new Set(list.map((entry) => (isRecord(entry) ? entry.name : undefined)));
  return [...list, ...found.filter((one) => !named.has(one.name))];
}

/** The major number of an installed version: `18.3.1` -> 18, `19.0.0-rc.1` -> 19. */
export function majorVersion(version: string): number | undefined {
  const match = /^(\d+)/.exec(version.trim());
  return match?.[1] === undefined ? undefined : Number(match[1]);
}

/**
 * A package specifier (C1 PACKAGE_SPECIFIER) without `.` or `..` segments: the pattern lets a
 * subpath hold them, and `@acme/ui/../../x` would climb out of node_modules.
 */
export function isPackageSpecifier(from: string): boolean {
  return (
    PACKAGE_SPECIFIER.test(from) && !from.split('/').some((part) => part === '.' || part === '..')
  );
}

/** A kit learned for the person's project (any source but built-in), as opposed to one shipped with kitvas. */
export const isProjectKit = (kit: Kit): boolean => kit.source.type !== 'builtin';

/** A kit whose components an agent wrote into its own `components/` folder (Figma, web, images, code). */
export const isWrittenKit = (kit: Kit): boolean =>
  kit.source.type === 'figma' ||
  kit.source.type === 'web' ||
  kit.source.type === 'images' ||
  kit.source.type === 'code';

/**
 * A kit whose components are its source's own code, which kitvas runs and never writes: of an npm or
 * repo source, or of a folder or a package kitvas put behind a file for each component (a Vue one).
 */
export const runsItsSource = ({ source, runtime }: Kit): boolean =>
  source.type === 'npm' ||
  source.type === 'repo' ||
  (source.type === 'code' &&
    (source.runs !== undefined || runtime.packages.some((one) => one.name === source.package)));

/** The packages a kit names on purpose: its npm source and `runtime.packages`. */
function declaredPackages(kit: Kit): Set<string> {
  const names = kit.runtime.packages.map((entry) => entry.name);
  if (kit.source.type === 'npm') names.push(kit.source.package);
  return new Set(names);
}

/**
 * What a provider import, a binding or a style import of a project kit names; each may be a package
 * or a file of the project. Both shapes overlap (`src/theme` is a valid package specifier), so the
 * rule is: a scoped specifier, or one whose package the kit declares in `runtime.packages` or as its
 * npm source, is a package; any other project path is a file of the project. `undefined` when it is
 * neither shape.
 */
export function moduleKind(kit: Kit, from: string): TargetKind | undefined {
  const isSpecifier = isPackageSpecifier(from);
  if (isWrittenKit(kit)) {
    // A written kit has no project paths: its own files, or a package it declares.
    if (KIT_PATH.test(from)) return 'kit';
    return isSpecifier && declaredPackages(kit).has(packageOf(from)) ? 'package' : undefined;
  }
  if (isSpecifier && (from.startsWith('@') || declaredPackages(kit).has(packageOf(from)))) {
    return 'package';
  }
  if (PROJECT_PATH.test(from)) return 'project';
  return isSpecifier ? 'package' : undefined;
}

/**
 * What a component's `import.from` names: always a package in an npm kit, always a file of the
 * project in a repo kit. `undefined` when it does not fit the kit's source (or for a built-in kit).
 */
export function componentKind(kit: Kit, from: string): TargetKind | undefined {
  switch (kit.source.type) {
    case 'npm':
      return isPackageSpecifier(from) ? 'package' : undefined;
    case 'repo':
      return moduleKind(kit, from) === 'project' ? 'project' : undefined;
    case 'figma':
    case 'web':
    case 'images':
    case 'code':
      return KIT_PATH.test(from) ? 'kit' : undefined;
    case 'builtin':
      return undefined;
  }
}

/**
 * What a helper's `import.from` names: what a component's would, else a package the kit declares
 * (a repo kit's helper may come from a package its components draw).
 */
export function helperKind(kit: Kit, from: string): TargetKind | undefined {
  return componentKind(kit, from) ?? moduleKind(kit, from);
}

export type ImportTarget = {
  /** Where in kit.json: `components.Button.import.from`, `runtime.styles.imports.0`. */
  at: string;
  /** Who imports it, for messages: a component, a provider, a binding or the style imports. */
  label: string;
  from: string;
  kind: TargetKind | undefined;
};

type Provider = Kit['runtime']['providers'][number];
type PropSet = Pick<Provider, 'props' | 'bindings'> & { at: string };

/** A provider's own props and bindings, then each theme's (ADR 0106), with their place in kit.json. */
function providerSets(provider: Provider, at: string): PropSet[] {
  return [
    { at, props: provider.props, bindings: provider.bindings },
    ...Object.entries(provider.themes ?? {}).map(([theme, set]) => ({
      at: `${at}.themes.${theme}`,
      ...set,
    })),
  ];
}

/**
 * Every module a project kit imports, in kit.json order (a helper's import is read as a
 * component's); [] for a built-in kit.
 */
export function importTargets(kit: Kit): ImportTarget[] {
  if (!isProjectKit(kit)) return [];
  const named = (
    group: string,
    name: string,
    from: string,
    kindOf: typeof componentKind,
  ): ImportTarget => ({
    at: `${group}.${name}.import.from`,
    label: name,
    from,
    kind: kindOf(kit, from),
  });
  const targets = [
    ...kit.components.map((component) =>
      named('components', component.name, component.import.from, componentKind),
    ),
    ...kit.helpers.map((helper) => named('helpers', helper.name, helper.import.from, helperKind)),
  ];
  for (const [index, provider] of kit.runtime.providers.entries()) {
    const at = `runtime.providers.${index}`;
    const { from } = provider.import;
    targets.push({
      at: `${at}.import.from`,
      label: provider.import.name ?? at,
      from,
      kind: moduleKind(kit, from),
    });
    for (const set of providerSets(provider, at)) {
      for (const [prop, binding] of Object.entries(set.bindings)) {
        targets.push({
          at: `${set.at}.bindings.${prop}.from`,
          label: binding.name,
          from: binding.from,
          kind: moduleKind(kit, binding.from),
        });
      }
    }
  }
  for (const [index, from] of kit.runtime.styles.imports.entries()) {
    targets.push({
      at: `runtime.styles.imports.${index}`,
      label: 'runtime.styles.imports',
      from,
      kind: styleKind(kit, from),
    });
  }
  return targets;
}

const NODE_MODULES = 'node_modules/';

/**
 * A style file of the package a `code` kit was compiled from, named as `source.styles` names one:
 * `node_modules/<package>/<path>.css`, the package by its exact name, no `.` or `..` segment.
 */
export function isOwnPackageStyle(kit: Kit, from: string): boolean {
  const { source } = kit;
  if (source.type !== 'code' || source.package === undefined) return false;
  const inside = from.slice(NODE_MODULES.length);
  return (
    from.startsWith(NODE_MODULES) &&
    from.endsWith('.css') &&
    isPackageSpecifier(inside) &&
    packageOf(inside) === source.package
  );
}

/**
 * A style import: as any module, and in a `code` kit a style file of the project too, or of the
 * package it was compiled from, which the copies' bundle takes from the project's `node_modules`.
 */
export function styleKind(kit: Kit, from: string): TargetKind | undefined {
  const kind = moduleKind(kit, from);
  if (kind !== undefined || kit.source.type !== 'code') return kind;
  return PROJECT_PATH.test(from) || isOwnPackageStyle(kit, from) ? 'project' : undefined;
}

/**
 * Names that generated code writes without quotes (provider imports, provider props, bindings)
 * must be plain names. Checked for every kit: a kit in a project folder may say it is built in.
 */
function nameIssues(kit: Kit): KitIssue[] {
  const issues: KitIssue[] = [];
  const check = (name: string, pattern: RegExp, path: string): void => {
    if (!pattern.test(name)) issues.push({ path, key: 'kitIssue.nameInvalid', params: { name } });
  };
  for (const [index, provider] of kit.runtime.providers.entries()) {
    const at = `runtime.providers.${index}`;
    if (provider.import.name !== undefined && provider.import.default !== true) {
      check(provider.import.name, IDENTIFIER, `${at}.import.name`);
    }
    for (const set of providerSets(provider, at)) {
      for (const prop of Object.keys(set.props)) check(prop, PROP_NAME, `${set.at}.props.${prop}`);
      for (const [prop, binding] of Object.entries(set.bindings)) {
        check(prop, PROP_NAME, `${set.at}.bindings.${prop}`);
        check(binding.name, IDENTIFIER, `${set.at}.bindings.${prop}.name`);
      }
    }
  }
  return issues;
}

function importIssueKey(kit: Kit): string {
  if (kit.source.type === 'npm') return 'kitIssue.importNotPackage';
  return isWrittenKit(kit) ? 'kitIssue.importNotKitPath' : 'kitIssue.importNotProjectPath';
}

/**
 * `project`, `original` and `around` belong to a `code` kit, and a component names files or a
 * package.
 */
function codeKitIssues(kit: Kit): KitIssue[] {
  const issues: KitIssue[] = [];
  const isCode = kit.source.type === 'code';
  if (kit.source.type === 'code') {
    // A folder, or an installed package with its version: exactly one of the two.
    const { root, path, runs, package: name, version } = kit.source;
    const folder = path !== undefined && name === undefined && version === undefined;
    const installed =
      path === undefined && root === undefined && name !== undefined && version !== undefined;
    if (!folder && !installed) {
      issues.push({ path: 'source', key: 'kitIssue.codeSourceOneOf', params: {} });
    }
    if (runs !== undefined && path === undefined) {
      issues.push({ path: 'source.runs', key: 'kitIssue.codeRunsFolder', params: {} });
    }
  }
  for (const component of kit.components) {
    const { project } = component;
    if (project !== undefined && !isCode) {
      issues.push({
        path: `components.${component.name}.project`,
        key: 'kitIssue.onlyCodeKit',
        params: { component: component.name, field: 'project' },
      });
    }
    const given = [project?.files, project?.package].filter((part) => part !== undefined).length;
    if (project !== undefined && given !== 1) {
      issues.push({
        path: `components.${component.name}.project`,
        key: 'kitIssue.originOneOf',
        params: { component: component.name },
      });
    }
    if (isCode) continue;
    for (const [index, example] of component.examples.entries()) {
      for (const field of ['original', 'around'] as const) {
        if (example[field] === undefined) continue;
        issues.push({
          path: `components.${component.name}.examples.${index}.${field}`,
          key: 'kitIssue.onlyCodeKit',
          params: { component: component.name, field },
        });
      }
    }
  }
  return issues;
}

/** The source rules: plain names everywhere, and imports that fit a project kit's source. */
export function sourceIssues(kit: Kit): KitIssue[] {
  const issues = [...nameIssues(kit), ...codeKitIssues(kit)];
  const key = importIssueKey(kit);
  for (const target of importTargets(kit)) {
    if (target.kind !== undefined) continue;
    issues.push({ path: target.at, key, params: { component: target.label, from: target.from } });
  }
  return issues;
}

/** What `kit new --from` names; `package` marks the installed package of `code:npm:<package>`. */
export type SourceFlag = {
  type: 'npm' | 'repo' | 'figma' | 'web' | 'images' | 'code';
  value: string;
  package?: true;
};

/**
 * `npm:<package>`, `repo:<folder>`, `figma:<url>`, `web:<url>`, `images:<folder>`,
 * `code:<folder>` or `code:npm:<package>`. A folder may
 * be written with backslashes, a leading `./` or a trailing slash; it comes back with forward
 * slashes and without them. A package name and a URL are kept as written. `undefined` for any
 * other shape.
 */
export function parseSourceFlag(text: string | undefined): SourceFlag | undefined {
  const match = /^(npm|repo|figma|web|images|code):(.+)$/.exec(text?.trim() ?? '');
  const type = match?.[1];
  const value = match?.[2]?.trim();
  if (!value) return undefined;
  if (type === 'code' && value.startsWith('npm:')) {
    const name = value.slice('npm:'.length).trim();
    return name ? { type, value: name, package: true } : undefined;
  }
  if (type === 'npm' || type === 'figma' || type === 'web') return { type, value };
  if (type !== 'repo' && type !== 'images' && type !== 'code') return undefined;
  const path = value
    .replaceAll('\\', '/')
    .replace(/^(?:\.\/)+/, '')
    .replace(/\/+$/, '');
  return path ? { type, value: path } : undefined;
}
