// What the kit module reads from the person's project's root file: the file that makes the React
// root (`createRoot(…).render(…)`, `hydrateRoot(…, …)`) or the layout whose default export renders
// `<html>`, with the providers around the application and the style sheets it imports; of a Vue
// application, the file that calls `createApp` or the Nuxt configuration, with its sheets alone.
// The domain keeps the shapes (`domain/described/root-facts.ts`); the port offers them to the reader.

import type { RootFacts } from '../domain/described/root-facts.ts';

export type { RootElement, RootFacts, RootValue } from '../domain/described/root-facts.ts';

/**
 * The first root file of `framework` in the project by path, read; undefined when it has none. The
 * reader's own files go into `workspace`.
 */
export type ReadProjectRoot = (
  project: string,
  workspace: string,
  framework: 'react' | 'vue',
) => Promise<RootFacts | undefined>;
