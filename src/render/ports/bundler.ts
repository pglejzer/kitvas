// Turns TSX into scripts for the browser: one bundle, or a draft's two parts (ADR 0102).

import type { DeclaredResolve } from '../../shared/index.ts';
import type { BuildError } from '../domain/report.ts';

export type BundleInput = {
  /** Absolute folder of the draft version; file names in errors and ids are relative to it. */
  workingDir: string;
  entry: { name: string; source: string };
  /** Import names to absolute files: `@kit`, `@draft`. */
  alias: Record<string, string>;
  /**
   * The project of a project kit: its `node_modules` supply `react` and `react-dom` when it has
   * them, and scripts and Sass files find their imports as its tsconfig.json says and then in its
   * `node_modules` (ADR 0092). Absent for a built-in kit.
   */
  project?: string | undefined;
  /** `resolve` of the kit's kit.json: what the project's build configuration adds to that. */
  resolve?: DeclaredResolve | undefined;
  /**
   * A plain script for a runtime outside the page (the hand-off's Figma builder): minified, and
   * the entry's exports kept on `var <globalName>`. Absent for drafts and catalogs.
   */
  script?: { globalName: string } | undefined;
  /**
   * `own`: Vue draws the page itself, as for the originals of a Vue package. Absent, a Vue
   * package's components run on React.
   */
  vue?: 'own' | undefined;
  /**
   * The page leaves the studio: the production code of React and of every package, and no element
   * ids. No path of a file is in the script.
   */
  production?: true;
};

export type BundleOutput = {
  js: string;
  /** CSS the bundled modules imported (plain CSS, CSS Modules, SCSS), in import order. */
  css: string;
  errors: BuildError[];
};

/** A draft's own part: the entry and the modules inside `own`. */
export type DraftPartInput = Omit<BundleInput, 'script' | 'vue'> & {
  /** Absolute folder whose modules the part holds: the version's `src/`. */
  own: string;
  /**
   * The module the kit's icons come from by name (`iconPackageOf`), which may lie in the project's
   * own code; null for none.
   */
  icons: string | null;
};

/**
 * The kit's icon module, as `outside` spells its file, and the names the draft takes from it,
 * sorted, each once.
 */
export type IconNames = { file: string; names: string[] };

export type DraftPartOutput = BundleOutput & {
  /** Absent when the draft takes no icon by name, or when the module must stay whole. */
  icons?: IconNames;
  /** The files the part's imports reach outside `own`, each once, sorted: the vendor part's modules. */
  outside: string[];
  /**
   * What else of the bundler the vendor part's code depends on (React's folders, the project's way
   * of finding files), as text for the vendor part's key.
   */
  setup: string;
  /**
   * Every file the part read, its modules and what their styles load, each once, sorted: a build
   * in which none of them changed keeps the part it has (`app/draft-part.ts`).
   */
  read: string[];
};

/** The vendor part of a draft: the modules a draft part named in `outside`. */
export type VendorPartInput = Omit<BundleInput, 'entry' | 'script' | 'vue'> & {
  modules: string[];
  /** The one of `modules` the part holds by these names alone (ADR 0186). */
  icons?: IconNames;
  /** The key the part carries; a draft part runs only on the vendor part with its key. */
  key: string;
  /**
   * The module that runs before all the others: React Refresh, in React's hook before react-dom
   * starts (ADR 0103). The part hands its exports on as `__KITVAS_VENDOR__.refresh`.
   */
  prologue: string;
};

export type ExportsInput = {
  /** Absolute folder the modules are resolved from (the project); nothing is written there. */
  workingDir: string;
  /** Package specifiers or absolute files with forward slashes; each is read on its own. */
  modules: string[];
  /** As in BundleInput: the project whose `react`, `react-dom` and import patterns the modules get. */
  project?: string | undefined;
  /** As in BundleInput. */
  resolve?: DeclaredResolve | undefined;
};

export type ExportsOutput = {
  /** The names the modules export at run time, each once, sorted; types are not among them. */
  names: string[];
  /** Why the modules did not bundle; `names` is then empty. */
  errors: BuildError[];
};

export interface Bundler {
  /** One file compiled alone with JSX as dev calls. `undefined` when it does not parse. */
  transform(source: string, file: string): Promise<string | undefined>;
  /** One script of the entry and everything it imports. */
  bundle(input: BundleInput): Promise<BundleOutput>;
  /**
   * A script or a sheet made small, without its comments but the legal ones; a sheet's rules stay
   * as they are written. A step of its own and no option of `bundle`: a bundle's module marks are
   * put in by the written name of the bundler's helper.
   */
  minify(text: string, kind: 'js' | 'css'): Promise<string>;
  /**
   * A draft's own part (ADR 0102): every import that leads outside `own` is read at run time from
   * the vendor part (`__KITVAS_VENDOR__`), and its file is named in `outside`. Each module of code
   * registers its components with React Refresh after its own text (ADR 0103). A module of `own`
   * takes in only `own`, the kit and installed packages; any other file is an error (ADR 0175).
   */
  draftPart(input: DraftPartInput): Promise<DraftPartOutput>;
  /**
   * The vendor part: `prologue`, then `modules`, as one script that sets `__KITVAS_VENDOR__` with
   * `key`.
   */
  vendorPart(input: VendorPartInput): Promise<BundleOutput>;
  /**
   * What modules export (`kit exports`, ADR 0081): each is bundled behind a probe that re-exports
   * it, and the names are read from the bundler's account of the probe. No code of a module runs.
   */
  exportNames(input: ExportsInput): Promise<ExportsOutput>;
  /** Stops whatever the bundler keeps running. Safe to call when nothing was started. */
  dispose(): Promise<void>;
}

/** Bundles of one page built again and again, as `kit compile` draws a kit round after round. */
export type BundleSession = {
  /** The same script and CSS as `Bundler.bundle`; what did not change since the last one is kept. */
  bundle(input: BundleInput): Promise<BundleOutput>;
  /** Lets go of what is kept, also after a bundle that failed. */
  close(): Promise<void>;
};

/** A bundler that can keep a build between bundles. */
export interface SessionBundler extends Bundler {
  session(): BundleSession;
}
