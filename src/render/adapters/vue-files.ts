// esbuild plugin: a project's own `.vue` files, compiled by the compiler of the project's own Vue. A
// file becomes one module: its script with the render of its template, then an import of each of its
// sheets, so that a child's sheets come first, as in Vue's own build. A sheet is a module of a
// namespace of its own. `<file>.vue?style` is a module of the sheets that dress every page, alone.
// The `.vue` files and the project's scripts get the names its build gives them without an import.

import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import type { Loader, OnLoadResult, Plugin } from 'esbuild';
import {
  type GlobalNames,
  loadVueCompiler,
  pathTargets,
  type VueCompiler,
} from '../../shared/index.ts';
import { ownScripts, withImports } from './given-names.ts';
import { inPackage } from './missing-package.ts';
import { realPath, relativeFile } from './real-path.ts';
import type { ScssFailure, ScssLookup, ScssTextCompile } from './sass-pipeline.ts';
import { failureMessage } from './scss-plugin.ts';

export type VueFilesOptions = {
  /** The project whose `vue` compiles, and whose packages read the other languages of a sheet. */
  project: string;
  /** Error files are given relative to it, like esbuild's own. */
  workingDir: string;
  /** Where an import of a type and a load of a sheet lead. */
  lookup: ScssLookup;
  sass: ScssTextCompile | undefined;
  /** The names the project's build gives its files without an import. */
  values: GlobalNames['values'];
};

/** A module of code. */
type Script = { contents: string; loader: Loader; resolveDir: string };

type Descriptor = ReturnType<VueCompiler['parse']>['descriptor'];

/** Reads a file the result is made from; `undefined` when it is not there. */
type Read = (file: string) => string | undefined;

/** The namespace of the sheets, and what the import of one starts with. */
const SHEET = 'kitvas-vue-sheet';

/** The end of an import that takes only the sheets a file has for every page. */
const GLOBAL_SHEETS = '?style';

/** A name a compiled template reads of its component, as its script does not have it. */
const OF_CONTEXT = /\b_ctx\.([\w$]+)/g;

const SCRIPT_BLOCK = /<script\b[\s\S]*?<\/script>/g;

/** An import of a name: neither a relative path nor an absolute one. */
const NAMED_IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"./\n][^'"\n]*)\2/g;

/** A module of Nuxt's build (`nuxt-names.ts`): a file the project's patterns lead to holds its types alone. */
const OF_NUXT_BUILD = /^#(?:imports$|components$|build\/)/;

/** The endings Vue tries for a file that holds types. */
const TYPE_ENDINGS = ['', '.ts', '.tsx', '.d.ts'];

/** Vue's message with the piece of the file under it: the file, the line and the marks below it. */
const FRAMED = /^([\s\S]+?)\n\n(.+)\n(?:.*\n)*?(\d+) *\|.*\n {3}\| {2}( *)\^/;

export const isFile = (file: string): boolean =>
  statSync(file, { throwIfNoEntry: false })?.isFile() === true;

const readText: Read = (file) => {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
};

/**
 * Vue follows the relative imports of a type by itself, and asks TypeScript about any other. So a
 * name that the project's import patterns lead to a file is written as the way there.
 */
function nearImports(text: string, file: string, paths: ScssLookup['paths']): string {
  return text.replace(NAMED_IMPORT, (whole, before: string, quote: string, name: string) => {
    if (OF_NUXT_BUILD.test(name)) return whole;
    for (const target of pathTargets(paths, name).flatMap((path) => [path, `${path}/index`])) {
      const ending = TYPE_ENDINGS.find((each) => isFile(target + each));
      if (ending === undefined) continue;
      // Without the ending: beside a file of types may stand the script esbuild takes.
      const found = relativeFile(dirname(file), target + ending);
      const path = found.slice(0, found.length - ending.length);
      return `${before}${quote}${path.startsWith('../') ? '' : './'}${path}${quote}`;
    }
    return whole;
  });
}

/** An error of Vue, of PostCSS or of a sheet's language, at its place in a file. */
function placed(cause: unknown, file: string): ScssFailure {
  type Place = { line?: number; column?: number };
  const failure = cause as Place & {
    message?: string;
    reason?: string;
    file?: string;
    loc?: { start?: Place };
  };
  const message = failure.reason ?? failure.message ?? String(cause);
  const [, text = message, at = failure.file ?? file, line, before] = FRAMED.exec(message) ?? [];
  const start = failure.loc?.start ?? failure;
  return Object.assign(new Error(text), {
    file: at,
    line: line === undefined ? (start.line ?? 0) : Number(line),
    column: before === undefined ? (start.column ?? 0) : before.length + 1,
  });
}

/**
 * Keeps each result while every file it was made from has the same text: a session asks for the same
 * files at each build. A failure is made again, since a file it did not find may be there now.
 */
function keeper(workingDir: string) {
  const kept = new Map<string, { texts: Map<string, string | undefined>; result: OnLoadResult }>();
  return async (
    key: string,
    file: string,
    make: (read: Read) => Promise<OnLoadResult>,
  ): Promise<OnLoadResult> => {
    const last = kept.get(key);
    if (last && [...last.texts].every(([path, text]) => readText(path) === text)) {
      return last.result;
    }
    const texts = new Map<string, string | undefined>();
    const read: Read = (path) => {
      const text = readText(path);
      texts.set(path, text);
      return text;
    };
    try {
      const result = { ...(await make(read)), watchFiles: [...texts.keys()] };
      kept.set(key, { texts, result });
      return result;
    } catch (cause) {
      return {
        errors: [failureMessage(placed(cause, file), file, workingDir)],
        watchFiles: [...texts.keys()],
      };
    }
  };
}

export function vueFilesPlugin({
  project,
  workingDir,
  lookup,
  sass,
  values,
}: VueFilesOptions): Plugin {
  const { paths } = lookup;
  const need = createRequire(join(project, 'package.json'));

  /** The project's TypeScript, for a type of a package; one without `sys` has no way to look it up. */
  const typescript = (): unknown => {
    try {
      const found = need('typescript') as { sys?: unknown };
      return found.sys === undefined ? undefined : found;
    } catch {
      return undefined;
    }
  };

  let loading: Promise<VueCompiler> | undefined;
  const vue = (): Promise<VueCompiler> => {
    loading ??= loadVueCompiler(project).then((compiler) => {
      compiler.registerTS(() => typescript() as never);
      return compiler;
    });
    return loading;
  };

  const scopeOf = (file: string): string =>
    `data-v-${createHash('sha256').update(relativeFile(project, file)).digest('hex').slice(0, 8)}`;

  const describe = (compiler: VueCompiler, file: string, read: Read): Descriptor => {
    const text = (read(file) ?? '').replace(SCRIPT_BLOCK, (block) =>
      nearImports(block, file, paths),
    );
    const { descriptor, errors } = compiler.parse(text, { filename: file, sourceMap: false });
    if (errors.length > 0) throw placed(errors[0], file);
    return descriptor;
  };

  /** The file a template or a sheet names in its `src`. */
  const partAt = (file: string, src: string, read: Read): { from: string; text: string } => {
    const from = [resolve(dirname(file), src), ...pathTargets(paths, src)].find(isFile);
    if (from === undefined) throw new Error(`There is no file "${src}", which a src names.`);
    return { from, text: read(from) ?? '' };
  };

  /** `compileScript`, which reads the files its types come from. */
  const compileScript = (
    compiler: VueCompiler,
    descriptor: Descriptor,
    options: Parameters<VueCompiler['compileScript']>[1],
    read: Read,
  ): ReturnType<VueCompiler['compileScript']> => {
    const types: string[] = [];
    const readFile: Read = (file) => {
      types.push(file);
      const text = read(file);
      return text === undefined ? undefined : nearImports(text, file, paths);
    };
    try {
      return compiler.compileScript(descriptor, {
        ...options,
        fs: { fileExists: isFile, readFile, realpath: realPath },
      });
    } finally {
      // Vue keeps what it read of a type file for as long as the process lives.
      for (const file of types) compiler.invalidateTypeCache(file);
    }
  };

  /** `code` with each name the build gives written as a free one, which its module then imports. */
  const withValues = (code: string): string =>
    code.replace(OF_CONTEXT, (whole, name: string) => (values.has(name) ? name : whole));

  const moduleOf = async (file: string, read: Read): Promise<Script> => {
    const compiler = await vue();
    const descriptor = describe(compiler, file, read);
    const { script, scriptSetup, styles } = descriptor;
    const own = scriptSetup ?? script;
    const lang = own?.lang ?? extname(own?.src ?? '').slice(1);
    if (/^[jt]sx$/.test(lang)) {
      throw new Error(
        `A script with lang="${lang}" is not read: the JSX of Vue is another language than React's.`,
      );
    }
    const id = scopeOf(file);
    const scoped = styles.some((style) => style.scoped === true);

    const block = descriptor.template;
    const { from, text } =
      block?.src === undefined
        ? { from: file, text: block?.content ?? '' }
        : partAt(file, block.src, read);
    const template = block && {
      type: block.type,
      attrs: block.attrs,
      loc: block.loc,
      content: text,
      ...(block.ast === undefined ? {} : { ast: block.ast }),
    };
    const templateOptions = {
      slotted: descriptor.slotted,
      ...(block?.lang === undefined || block.lang === 'html'
        ? {}
        : {
            preprocessLang: block.lang,
            preprocessCustomRequire: need,
            preprocessOptions: { doctype: 'html' },
          }),
    };

    const code: string[] = [];
    let bindings: ReturnType<VueCompiler['compileScript']>['bindings'];
    if (own === null) {
      code.push('const __sfc__ = {};');
    } else if (own.src !== undefined) {
      // esbuild reads it as the module it is. A copy, since two files may share one script.
      const src = JSON.stringify(own.src);
      code.push(
        `import __own__ from ${src};`,
        `export * from ${src};`,
        'const __sfc__ = { ...__own__ };',
      );
    } else {
      const options = {
        id,
        inlineTemplate: true,
        genDefaultAs: '__sfc__',
        isProd: false,
        sourceMap: false,
        templateOptions,
      };
      const compiled = compileScript(compiler, { ...descriptor, template }, options, read);
      code.push(withValues(compiled.content));
      bindings = compiled.bindings;
    }
    if (template !== null && scriptSetup === null) {
      const render = compiler.compileTemplate({
        ...templateOptions,
        source: template.content,
        ...(template.ast === undefined ? {} : { ast: template.ast }),
        filename: from,
        id,
        scoped,
        compilerOptions: {
          isTS: lang === 'ts',
          ...(bindings === undefined ? {} : { bindingMetadata: bindings }),
        },
      });
      if (render.errors.length > 0) throw placed(render.errors[0], from);
      code.push(
        // The script may have a `render` of its own.
        withValues(render.code).replace(
          /^export function render\(/m,
          () => 'function __sfc_render__(',
        ),
        '__sfc__.render = __sfc_render__;',
      );
    }

    const modules: string[] = [];
    styles.forEach(({ module }, index) => {
      const sheet = JSON.stringify(`${SHEET}:${index}`);
      if (module === undefined) {
        code.push(`import ${sheet};`);
        return;
      }
      code.push(`import __sheet${index}__ from ${sheet};`);
      modules.push(`${JSON.stringify(module === true ? '$style' : module)}: __sheet${index}__`);
    });
    if (modules.length > 0) code.push(`__sfc__.__cssModules = { ${modules.join(', ')} };`);
    if (scoped) code.push(`__sfc__.__scopeId = ${JSON.stringify(id)};`);
    code.push('export default __sfc__;', '');
    return {
      contents: code.join('\n'),
      loader: lang === 'ts' ? 'ts' : 'js',
      resolveDir: dirname(file),
    };
  };

  /** Only the sheets the file has for every page: its component does not run. */
  const globalSheets = async (file: string, read: Read): Promise<Script> => {
    const { styles } = describe(await vue(), file, read);
    const code = styles.flatMap(({ scoped, module }, index) =>
      scoped === true || module !== undefined
        ? []
        : [`import ${JSON.stringify(`${SHEET}:${index}`)};`],
    );
    return { contents: code.join('\n'), loader: 'js', resolveDir: dirname(file) };
  };

  const sheetOf = async (file: string, index: number, read: Read): Promise<OnLoadResult> => {
    const compiler = await vue();
    const style = describe(compiler, file, read).styles[index];
    if (style === undefined) throw new Error(`There is no sheet ${index} in this file.`);
    const { from, text } =
      style.src === undefined
        ? // On the lines it has in the file, so an error names the right one.
          { from: file, text: '\n'.repeat(style.loc.start.line - 1) + style.content }
        : partAt(file, style.src, read);
    const lang = style.lang ?? extname(style.src ?? '').slice(1);
    const options = { filename: from, id: scopeOf(file), scoped: style.scoped === true };
    const syntax = lang === 'sass' ? 'indented' : lang === 'scss' ? 'scss' : undefined;
    let source = text;
    if (sass !== undefined && syntax !== undefined) {
      const { css, loaded } = await sass(text, from, syntax, lookup);
      source = css;
      for (const path of loaded) read(path);
    }
    const compiled = await compiler.compileStyleAsync({
      ...options,
      source,
      // Vue leaves a language it does not know as it is, plain CSS too.
      ...(sass !== undefined && syntax !== undefined
        ? {}
        : { preprocessLang: lang as 'less', preprocessCustomRequire: need }),
    });
    if (compiled.errors.length > 0) throw placed(compiled.errors[0], from);
    for (const path of compiled.dependencies) read(resolve(dirname(from), path));
    return {
      contents: compiled.code,
      loader: style.module === undefined ? 'css' : 'local-css',
      resolveDir: dirname(from),
    };
  };

  // Outside `setup`: a build made again for a missing package keeps what the first one compiled.
  const keep = keeper(workingDir);
  return {
    name: 'kitvas-vue-files',
    setup(build) {
      const complete = async (script: Script): Promise<Script> => ({
        ...script,
        contents: await withImports(build.esbuild, script.contents, script.loader, values),
      });
      build.onLoad({ filter: /\.vue$/, namespace: 'file' }, ({ path, suffix }) => {
        const file = path.split('\\').join('/');
        const make = suffix === GLOBAL_SHEETS ? globalSheets : moduleOf;
        return keep(file + suffix, file, async (read) => complete(await make(file, read)));
      });
      if (values.size > 0) {
        build.onLoad({ filter: ownScripts(project), namespace: 'file' }, ({ path }) => {
          if (inPackage(path)) return undefined;
          const loader = extname(path).replace(/^\.m?/, () => '') as Loader;
          return keep(path, path, (read) =>
            complete({ contents: read(path) ?? '', loader, resolveDir: dirname(path) }),
          );
        });
      }
      build.onResolve({ filter: new RegExp(`^${SHEET}:`) }, ({ path, importer }) => {
        const index = Number(path.slice(SHEET.length + 1));
        return {
          // The file's name comes last: esbuild names the classes of a CSS module after it.
          path: `${index}/${relativeFile(workingDir, importer)}`,
          namespace: SHEET,
          pluginData: { file: importer.split('\\').join('/'), index },
        };
      });
      build.onLoad({ filter: /.*/, namespace: SHEET }, ({ path, pluginData }) => {
        const { file, index } = pluginData as { file: string; index: number };
        return keep(path, file, (read) => sheetOf(file, index, read));
      });
    },
  };
}
