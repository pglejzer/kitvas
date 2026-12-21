// Source of the catalog bundle's entry: every example of a kit as a function, rendered one at a
// time into #root when the studio's frame asks for it (`?example=<key>`), or one after another on a
// page kept loaded: each render unmounts the root of the render before and makes a new one on
// #root, so nothing of the last example's tree stays. `kitvas-example`
// (client/frame/page/example.ts) reads the key and reports the page's height to the studio;
// `kitvas-contexts` (client/frame/page/react/contexts.ts) reads React's contexts for `kit verify`
// and the trial of `kit compile`, and the kit goes on `globalThis` so it knows the kit's names.
// Example code comes from kit.json and is inserted as JSX text, so only code that already passed
// `exampleFunction` through the bundler's transform may be given to `catalogMountSource`. The
// examples take the kit's components and helpers from `@kit`, and the icons of the kit's icon
// package from that package by name. A kit with an icon component also gets the icon sheet
// (`icon-sheet.ts`) under its own key. A kit with themes shows the theme `?opt-theme=<id>` names
// (ADR 0114): `kitvas-example` writes its choice and attributes on the page, and the render gives
// the providers that theme's props (ADR 0106). An example's leading `const` lines are hook calls
// written before its `return`; one marked `opens` has its first closed expander button pressed
// right after it renders, and one marked `server` is drawn by the server renderer and put into
// #root as markup, so its scripts run (ADR 0161).

import type { DraftOption } from '../../shared/index.ts';
import { ICON_SHEET_KEY, type IconSheet, iconSheetSource } from './icon-sheet.ts';
import { unmarkedLine } from './mount.ts';
import { type MountProvider, providerSource } from './provider-source.ts';
import { readSites } from './sites.ts';

/**
 * One example. `opens`: the render presses the first closed expander button after it draws.
 * `server`: drawn by the server renderer and put into `#root` as markup.
 */
export type CatalogExample = { key: string; code: string; opens?: true; server?: true };

/** The file name the catalog's entry is bundled under; its element marks are keyed by it. */
export const CATALOG_ENTRY = 'kitvas-catalog.tsx';

/**
 * The element id kitvas hands a kit component written in an example: `<example key>:<name>`. A
 * component that puts the props it does not name on its root element shows it on the page (W10).
 */
export const exampleMarkOf = (key: string, component: string): string => `${key}:${component}`;

/**
 * The element ids of the catalog for the bundler: the place of each kit component written in an
 * example (`<entry>:<line>:<column>`) to `exampleMarkOf`. `compiled` is `source` as the bundler's
 * transform prints it with dev JSX under `CATALOG_ENTRY`; none when its elements cannot be read.
 */
export function catalogMarks(
  source: string,
  compiled: string,
  examples: CatalogExample[],
  components: string[],
): Record<string, string> {
  const sites = readSites(compiled);
  if (!sites) return {};
  // Each example's lines in the entry, as `exampleFunction` writes them; 1-based, like the sites.
  const lines = source.split('\n');
  const spans = examples.map((example, index) => {
    const first = lines.indexOf(`function KitvasExample${index}() {`) + 1;
    return { key: example.key, first, last: first + example.code.split('\n').length + 3 };
  });
  const names = new Set(components);
  const marks: Record<string, string> = {};
  for (const site of sites) {
    if (!names.has(site.tag)) continue;
    const span = spans.find(
      (one) => one.first > 0 && one.first <= site.line && site.line <= one.last,
    );
    if (span)
      marks[`${CATALOG_ENTRY}:${site.line}:${site.column}`] = exampleMarkOf(span.key, site.tag);
  }
  return marks;
}

/** A kit's themes for its catalog page: as the option `theme`, and what each one sets. */
export type CatalogThemes = {
  option: DraftOption;
  /** Theme id to its attributes; only the themes that have some. */
  attributes: Readonly<Record<string, Readonly<Record<string, string>>>>;
};

export type CatalogMountInput = {
  providers: MountProvider[];
  /**
   * Every name the examples take from `@kit`: the catalog's components, then the kit's helpers. A
   * name the kit does not export is not a bundle error.
   */
  components: string[];
  /** The names the examples take from the kit's icon package (`from`), each by name. */
  icons?: { from: string; names: string[] } | undefined;
  examples: CatalogExample[];
  /** The kit's icons on one grid, shown for `?example=kitvas-icons`; absent without icons. */
  sheet?: IconSheet | undefined;
  /** The kit's themes; absent for a kit without any. */
  themes?: CatalogThemes | undefined;
  /** The kit components that fail when given the mark (`unmarked` of kit.json); see `MountInput`. */
  unmarked: string[];
};

/**
 * kitvas's own frame chrome around the examples; the only raw sizes outside a kit. A modal
 * `<dialog>` is centred and capped to the frame by the browser, so in a short frame it would be
 * cut: here it starts at the top at full height, and the frame grows to fit it.
 */
export const CATALOG_BODY_RULE = [
  'body {',
  '  margin: 0;',
  '  padding: 16px;',
  '}',
  'dialog:modal {',
  '  inset-block-end: auto;',
  '  margin-block: 16px;',
  '  max-height: none;',
  '}',
  '',
].join('\n');

/** The catalog's sheet: the kit's tokens, the kit's styles, then the page rule. */
export const catalogCss = (tokensCss: string, kitCss: string): string =>
  [tokensCss, kitCss, CATALOG_BODY_RULE].join('\n');

/**
 * One example as a function component. The fragment sits on its own lines so a trailing `//` in
 * the code cannot swallow the closing tag. The parse check and the entry use this same text.
 */
export function exampleFunction(name: string, code: string): string {
  // The leading `const` lines are hook calls: statements of the function, before its `return`.
  const lines = code.split('\n');
  const found = lines.findIndex((line) => !line.startsWith('const '));
  const count = found === -1 ? lines.length : found;
  const hooks = lines.slice(0, count).map((line) => `  ${line}\n`);
  return `function ${name}() {\n${hooks.join('')}  return (<>\n${lines.slice(count).join('\n')}\n</>);\n}`;
}

/** The examples alone, as the entry writes them: the source a utility build reads class names from. */
export function examplesSource(examples: CatalogExample[]): string {
  const functions = examples.map((example, index) =>
    exampleFunction(`KitvasExample${index}`, example.code),
  );
  return `${functions.join('\n\n')}\n`;
}

export function catalogMountSource({
  providers,
  components,
  icons,
  examples,
  sheet,
  themes,
  unmarked,
}: CatalogMountInput): string {
  // The render is handed the theme that shows, so a provider takes that theme's props.
  const { imports, open, close } = providerSource(providers, themes ? 'theme' : undefined);
  const iconImport =
    icons === undefined || icons.names.length === 0
      ? []
      : [`import { ${icons.names.join(', ')} } from ${JSON.stringify(icons.from)};`];
  const names = examples.map((_, index) => `KitvasExample${index}`);
  const entries = examples.map(
    (example, index) => `[${JSON.stringify(example.key)}, ${names[index]}]`,
  );
  const keys = examples.map((example) => example.key);
  if (sheet) {
    entries.push(`[${JSON.stringify(ICON_SHEET_KEY)}, KitvasIconSheet]`);
    keys.push(ICON_SHEET_KEY);
  }
  const opening = examples.filter((example) => example.opens).map((example) => example.key);
  const served = examples.filter((example) => example.server).map((example) => example.key);
  const lines = [
    "import { flushSync } from 'react-dom';",
    "import { createRoot } from 'react-dom/client';",
    ...(served.length > 0 ? ["import { renderToString } from 'react-dom/server.browser';"] : []),
    "import { startExample } from 'kitvas-example';",
    // Before the kit: it numbers the contexts the kit creates and watches their reads.
    "import 'kitvas-contexts';",
    // Also before the kit: the effects it runs and the `findDOMNode` it may call.
    served.length > 0 ? "import { served } from 'kitvas-effects';" : "import 'kitvas-effects';",
    "import 'kitvas-find-dom-node';",
    "import * as Kit from '@kit';",
    "import { Component as ReactComponent } from 'react';",
    ...imports,
    ...iconImport,
    '',
    '(globalThis as { __KITVAS_KIT__?: unknown }).__KITVAS_KIT__ = Kit;',
    ...unmarkedLine(unmarked),
    '',
  ];
  // The entry is only bundled, never type-checked: the types below just keep the text valid TSX.
  if (components.length > 0) {
    lines.push(`const { ${components.join(', ')} } = Kit as Record<string, unknown>;`, '');
  }
  for (const [index, example] of examples.entries()) {
    lines.push(exampleFunction(names[index] ?? '', example.code), '');
  }
  if (sheet) lines.push(...iconSheetSource(sheet), '');
  lines.push(
    'let failed = false;',
    'class KitvasBoundary extends ReactComponent<{ children?: unknown }, { broken: boolean }> {',
    '  state = { broken: false };',
    '  static getDerivedStateFromError() {',
    '    return { broken: true };',
    '  }',
    '  componentDidCatch() {',
    '    failed = true;',
    '  }',
    '  render() {',
    '    return this.state.broken ? null : this.props.children;',
    '  }',
    '}',
    '',
    `const EXAMPLES: [string, () => unknown][] = [${entries.join(', ')}];`,
    ...(themes ? [`const THEMES = ${JSON.stringify(themes)};`] : []),
    ...(opening.length > 0 ? [`const OPENS: string[] = ${JSON.stringify(opening)};`] : []),
    ...(served.length > 0 ? [`const SERVER: string[] = ${JSON.stringify(served)};`] : []),
    'let last: ReturnType<typeof createRoot> | undefined;',
    'const render = (key: string, theme?: string): boolean => {',
    '  const entry = EXAMPLES.find((candidate) => candidate[0] === key);',
    "  const element = document.getElementById('root');",
    '  if (!element || !entry) return false;',
    '  last?.unmount();',
    '  last = undefined;',
    '  const KitvasShown = entry[1];',
    ...(served.length > 0
      ? [
          '  if (SERVER.includes(key)) {',
          '    try {',
          `      const markup = renderToString(${open}<KitvasShown />${close});`,
          // What the markup's scripts do is put down to the example's component.
          "      served(key.slice(0, key.lastIndexOf('.')), () =>",
          '        element.replaceChildren(document.createRange().createContextualFragment(markup)),',
          '      );',
          '    } catch {',
          '      return false;',
          '    }',
          '    return true;',
          '  }',
        ]
      : []),
    '  const root = createRoot(element);',
    '  last = root;',
    '  failed = false;',
    '  try {',
    `    flushSync(() => root.render(${open}<KitvasBoundary><KitvasShown /></KitvasBoundary>${close}));`,
    ...(opening.length > 0
      ? [
          '    if (OPENS.includes(key)) {',
          `      flushSync(() => element.querySelector<HTMLElement>('button[aria-expanded="false"]')?.click());`,
          '    }',
        ]
      : []),
    '  } catch {',
    '    return false;',
    '  }',
    '  return !failed;',
    '};',
    `startExample({ keys: ${JSON.stringify(keys)}, render${themes ? ', themes: THEMES' : ''} });`,
    '',
  );
  return lines.join('\n');
}
