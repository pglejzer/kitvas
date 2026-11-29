// The editor's compiler: esbuild's one-file `transform` with the options the build uses for
// element ids (render/adapters/esbuild-bundler.ts), so an id found here is the id the build gave.
// It keeps its last compiles: one request reads the same texts in several places (the edit, the
// structure, the inspect), and the code of a text never changes.

import { loadDep } from '../../shared/index.ts';
import type { EditCompiler } from '../ports/compiler.ts';

type Esbuild = typeof import('esbuild');

/** The compiler and a way to stop the esbuild service it keeps running. */
export type EsbuildCompiler = EditCompiler & { dispose(): Promise<void> };

const KEPT = 64;

/** `roots`: where packages are looked up, first match wins. esbuild loads on the first compile. */
export function createEsbuildCompiler(roots: string[]): EsbuildCompiler {
  let loaded: Promise<Esbuild> | undefined;
  const esbuild = (): Promise<Esbuild> => {
    loaded ??= loadDep<Esbuild>('esbuild', roots);
    return loaded;
  };

  const compile = async (text: string, file: string): Promise<string | null> => {
    const { transform } = await esbuild();
    try {
      const result = await transform(text, {
        loader: 'tsx',
        jsx: 'automatic',
        jsxDev: true,
        sourcefile: file,
        logLevel: 'silent',
      });
      return result.code;
    } catch (cause) {
      // esbuild rejects a text that does not parse with its `errors`; anything else is a failure.
      if (Array.isArray((cause as { errors?: unknown }).errors)) return null;
      throw cause;
    }
  };

  // A Map keeps the order of insertion: the first key is the oldest.
  const kept = new Map<string, Promise<string | null>>();
  return {
    jsxDev(text, file) {
      const key = `${file}\0${text}`;
      const known = kept.get(key);
      if (known !== undefined) return known;
      const code = compile(text, file);
      kept.set(key, code);
      const oldest = kept.keys().next().value;
      if (kept.size > KEPT && oldest !== undefined) kept.delete(oldest);
      // A compile that failed is not kept: the next one tries again.
      code.catch(() => kept.delete(key));
      return code;
    },

    async dispose() {
      if (loaded) await (await loaded).stop();
    },
  };
}
