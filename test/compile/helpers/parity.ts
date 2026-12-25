// The copy of an example, drawn as a page draws it (the compiled files and the example bundled by
// esbuild, drawn by React's server renderer, or by React in a real page), and a comparison of two markups that holds them to
// what a page shows: the same elements, attributes, classes and text, in any order of attributes.

import { posix } from 'node:path';
import { runInNewContext } from 'node:vm';
import type { Plugin } from 'esbuild';
import type { FunctionComponent } from 'react';
import type { BrowserSession } from '../../../src/checks/ports/browser.ts';
import type { Compiled, CompiledExample } from '../../../src/compile/domain/back/describe.ts';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';

const ROOTS = [PLUGIN_ROOT];
const esbuild = await loadDep<typeof import('esbuild')>('esbuild', ROOTS);
const React = await loadDep<typeof import('react')>('react', ROOTS);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  ROOTS,
);
/** The packages a compiled view or an example imports, as this process has them. */
const PACKAGES = new Map<string, unknown>([
  ['react', React],
  [
    'react/jsx-runtime',
    await loadDep<typeof import('react/jsx-runtime')>('react/jsx-runtime', ROOTS),
  ],
  ['react-dom', await loadDep<typeof import('react-dom')>('react-dom', ROOTS)],
  ['react-dom/client', await loadDep<typeof import('react-dom/client')>('react-dom/client', ROOTS)],
]);

const ENTRY = 'example.tsx';
const NAMESPACE = 'compiled';

/** The properties every element of a page has: a view asks its element which bound names it holds. */
const ON_EVERY_ELEMENT = {
  id: '',
  title: '',
  lang: '',
  dir: '',
  hidden: false,
  tabIndex: -1,
  attributes: [],
};
/** What a fresh element of a tag holds beyond those, as far as a test asks it. */
const ON_TAG: Record<string, Record<string, unknown>> = {
  input: { indeterminate: false, checked: false, value: '' },
};

/** The globals a CommonJS bundle reads, and the page's document as far as a view asks it. */
type Box = {
  module: { exports: Record<string, unknown> };
  require: (id: string) => unknown;
  document: { createElement: (tag: string) => Record<string, unknown> };
};

/**
 * Serves the entry and the compiled files from memory; a file the kit lacks fails the bundle. A
 * package is the page's own (`bundled`), or this process's, left to `require`.
 */
function compiledFiles(compiled: Compiled, entry: string, bundled: boolean): Plugin {
  const files = new Map(compiled.files.map((file) => [file.path, file.text]));
  return {
    name: 'compiled-files',
    setup(build) {
      build.onResolve({ filter: /.*/ }, ({ kind, path, importer, namespace }) => {
        if (kind === 'entry-point') return { path: ENTRY, namespace: NAMESPACE };
        // What a bundled package imports is its own.
        if (namespace !== NAMESPACE) return undefined;
        if (!path.startsWith('.')) return bundled ? undefined : { path, external: true };
        const base = posix.join(posix.dirname(importer), path);
        // A carried class and the carried code are scripts (`.js`), as a page's bundler finds them.
        const found = [base, `${base}.tsx`, `${base}.ts`, `${base}.js`].find((one) =>
          files.has(one),
        );
        if (found === undefined)
          return { errors: [{ text: `${importer} imports ${path}, which is not compiled` }] };
        return { path: found, namespace: NAMESPACE };
      });
      build.onLoad({ filter: /.*/, namespace: NAMESPACE }, ({ path }) => {
        if (path === ENTRY) return { contents: entry, loader: 'tsx', resolveDir: PLUGIN_ROOT };
        // A sheet styles the page; the markup does not hold it.
        if (path.endsWith('.css')) return { contents: '', loader: 'js' };
        const loader = path.endsWith('.tsx') ? 'tsx' : path.endsWith('.js') ? 'js' : 'ts';
        return { contents: files.get(path) ?? '', loader, resolveDir: PLUGIN_ROOT };
      });
    },
  };
}

/** The markup React draws for one example of `name`, with the compiled files as the kit. */
export async function drawCopy(
  compiled: Compiled,
  name: string,
  example: CompiledExample,
): Promise<string> {
  const entry = [
    ...[...new Set([name, ...example.imports])].map(
      (one) => `import { ${one} } from './components/${one}';`,
    ),
    'export default function Example() {',
    `  return <>${example.code}</>;`,
    '}',
    '',
  ].join('\n');
  const built = await esbuild.build({
    entryPoints: [ENTRY],
    bundle: true,
    write: false,
    format: 'cjs',
    jsx: 'automatic',
    plugins: [compiledFiles(compiled, entry, false)],
    logLevel: 'silent',
  });
  const box: Box = {
    module: { exports: {} },
    require: (id) => {
      if (!PACKAGES.has(id)) throw new Error(`The copy imports ${id}, which the test lacks`);
      return PACKAGES.get(id);
    },
    document: { createElement: (tag) => ({ ...ON_EVERY_ELEMENT, ...ON_TAG[tag] }) },
  };
  runInNewContext(built.outputFiles[0]?.text ?? '', box);
  const drawn = box.module.exports.default;
  if (typeof drawn !== 'function') throw new Error(`${name}: "${example.title}" draws nothing`);
  return renderToStaticMarkup(React.createElement(drawn as FunctionComponent));
}

/**
 * The markup of one example of `name` once React has drawn it in a real page (`session`) and its
 * effects have run and settled, with the compiled files as the kit; `sheet`, when given, is the
 * page's static sheet, in its head before anything is drawn.
 */
export async function drawLive(
  session: BrowserSession,
  compiled: Compiled,
  name: string,
  example: CompiledExample,
  sheet = '',
): Promise<string> {
  const entry = [
    "import { flushSync } from 'react-dom';",
    "import { createRoot } from 'react-dom/client';",
    ...[...new Set([name, ...example.imports])].map(
      (one) => `import { ${one} } from './components/${one}';`,
    ),
    ...(sheet === ''
      ? []
      : [
          `document.head.append(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(sheet)} }));`,
        ]),
    'function Example() {',
    `  return <>${example.code}</>;`,
    '}',
    'Object.assign(globalThis, {',
    '  draw: async () => {',
    '    // The timers the example sets for less than a second, until they run, and how many ran: a',
    '    // slow machine runs them later than set, so no wait of a fixed length is sure to see what',
    '    // they write.',
    '    const pending = new Set();',
    '    let ran = 0;',
    '    const wait = globalThis.setTimeout.bind(globalThis);',
    '    const drop = globalThis.clearTimeout.bind(globalThis);',
    '    globalThis.setTimeout = (work, ms, ...rest) => {',
    '      const id = wait(() => {',
    '        if (pending.delete(id)) ran += 1;',
    "        if (typeof work === 'function') work(...rest);",
    '      }, ms);',
    '      if ((ms ?? 0) < 1000) pending.add(id);',
    '      return id;',
    '    };',
    '    globalThis.clearTimeout = (id) => {',
    '      pending.delete(id);',
    '      drop(id);',
    '    };',
    "    const box = document.createElement('div');",
    '    document.body.append(box);',
    '    flushSync(() => createRoot(box).render(<Example />));',
    '    // Read once those timers have run and 150 ms pass with nothing new, no timer run among them',
    '    // (what one writes draws a moment later), for at most a second.',
    "    let drawn = '';",
    '    let seen = -1;',
    '    const moved = () => pending.size > 0 || seen !== ran || drawn !== box.innerHTML;',
    '    // An animation that ends is waited out: a busy machine draws its frames late.',
    '    const moving = () =>',
    '      document',
    '        .getAnimations()',
    "        .some((one) => one.playState === 'running' && one.effect.getComputedTiming().endTime !== Infinity);",
    '    for (let round = 0; moving() || (round < 7 && moved()); round += 1) {',
    '      drawn = box.innerHTML;',
    '      seen = ran;',
    '      await new Promise((done) => wait(() => requestAnimationFrame(done), 150));',
    '    }',
    '    return box.innerHTML;',
    '  },',
    '});',
    '',
  ].join('\n');
  const built = await esbuild.build({
    entryPoints: [ENTRY],
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [compiledFiles(compiled, entry, true)],
    logLevel: 'silent',
  });
  const script = built.outputFiles[0]?.text ?? '';
  const report = await session.run?.({
    dir: PLUGIN_ROOT,
    css: [],
    script,
    call: 'draw',
    input: null,
    timeoutMs: 20000,
  });
  if (report?.state !== 'returned' || typeof report.value !== 'string')
    throw new Error(`${name}: "${example.title}" was not drawn: ${JSON.stringify(report)}`);
  return report.value;
}

/** Stops the esbuild service `drawCopy` starts. */
export const stopDrawing = (): Promise<void> => esbuild.stop();

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
};
const decode = (text: string): string =>
  text.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (entity) => ENTITIES[entity] ?? entity);

/**
 * One tag in one spelling: names in lower case as a page reads them, the original's marks for the
 * judge (`data-kv-…`) left out, the class names sorted, an empty class list dropped, the
 * attributes sorted, and `<br/>` as `<br>`.
 */
function spell(tag: string): string {
  const closing = /^<\/([^\s>]+)\s*>$/.exec(tag);
  if (closing !== null) return `</${(closing[1] ?? '').toLowerCase()}>`;
  const [, name = '', body = ''] = /^<([^\s/>]+)([\s\S]*?)\/?>$/.exec(tag) ?? [];
  const attributes = [...body.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].flatMap(
    ([, key = '', value = '']) => {
      const lower = key.toLowerCase();
      if (lower.startsWith('data-kv-')) return [];
      if (lower !== 'class') return [`${lower}="${decode(value)}"`];
      const classes = decode(value).split(/\s+/).filter(Boolean).sort();
      return classes.length === 0 ? [] : [`class="${classes.join(' ')}"`];
    },
  );
  const spelledAttributes = attributes
    .sort()
    .map((one) => ` ${one}`)
    .join('');
  return `<${name.toLowerCase()}${spelledAttributes}>`;
}

/** A markup as its tags and texts, each in one spelling, with no whitespace between tags. */
const spelled = (markup: string): string[] =>
  (
    markup
      .trim()
      .replace(/>\s+</g, '><')
      .match(/<[^>]*>|[^<]+/g) ?? []
  ).map((part) => (part.startsWith('<') ? spell(part) : JSON.stringify(decode(part))));

/** Whether two markups draw the same elements, attributes, classes and text. */
export const sameMarkup = (a: string, b: string): boolean =>
  spelled(a).join('\n') === spelled(b).join('\n');
