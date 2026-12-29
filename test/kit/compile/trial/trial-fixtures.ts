// What the tests of `trialKit` share (`compile-trial.test.ts`, `compile-trial-look.test.ts`):
// invented components, a kit.json as the compile wrote it, and a browser that draws each asked
// example of kit.json as it stands on disk, from a table of answers.

import type {
  Act,
  Described,
  DescribedComponent,
  DescribedProvider,
} from '../../../../src/compile/index.ts';
import { createProjectFiles } from '../../../../src/kit/adapters/project-files.ts';
import { trialKit } from '../../../../src/kit/app/compile-trial.ts';
import type { ExportedObject } from '../../../../src/kit/domain/base/exported-theme.ts';
import { describedEntry } from '../../../../src/kit/domain/described/entry.ts';
import type { RootAround } from '../../../../src/kit/domain/described/root-base.ts';
import type { DrawExamples, DrawnExample } from '../../../../src/kit/ports/draw.ts';
import type { Json } from '../../helpers/project-kit.ts';
import {
  asJson,
  compileDeps,
  fakeCompiler,
  KIT_ID,
  kitText,
  packageKitJson,
  packageProject,
} from '../fixtures.ts';

export const PACKAGE_NAME = 'fixture-ui';

/** A component with words for children: its example, alone and opening; no bare form. */
export function piece(name: string, words: string): DescribedComponent {
  const example = { title: 'Default', code: `<${name}>${words}</${name}>`, imports: [name] };
  return {
    name,
    import: { from: PACKAGE_NAME, name },
    description: `${name} of the test package.`,
    deprecated: false,
    host: { tags: [], role: null },
    controls: [],
    props: [],
    pairs: [],
    parts: [],
    styling: [],
    example,
    opening: `<${name}>`,
    alone: example,
    bare: null,
    full: null,
    fullOpening: null,
    last: [],
    open: [],
  };
}

export const providerOf = (name: string): DescribedProvider => ({
  import: { from: PACKAGE_NAME, name },
  props: {},
  bindings: {},
});

export const describedOf = (
  components: DescribedComponent[],
  providers: DescribedProvider[] = [],
): Described => ({
  source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
  components,
  helpers: [],
  styleProps: [],
  styles: [],
  unset: 0,
  skipped: [],
  missing: [],
  providers,
});

/** A project whose npm kit holds `components` as the compile wrote them, and `providers`. */
export const npmProject = (components: DescribedComponent[], providers: Json[] = []): string =>
  packageProject(
    packageKitJson({
      source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
      components: components.map((one) => asJson(describedEntry(one))),
      runtime: {
        packages: [
          { name: PACKAGE_NAME, version: '1.0.0' },
          { name: 'react', version: '19.3.1' },
        ],
        entry: 'generated/kit.ts',
        styles: { files: [], generated: 'none', imports: [] },
        providers,
        clientOnly: false,
      },
    }),
  );

type RawKit = {
  components: {
    name: string;
    deprecated?: boolean;
    unmarked?: boolean;
    examples: { code: string; imports: string[]; opens?: true; server?: true }[];
  }[];
  runtime: { providers: { import: { name: string } }[]; styles: { files: string[] } };
};

export const kitOf = (project: string): RawKit =>
  JSON.parse(kitText(project, 'kit.json')) as RawKit;

export const examplesOf = (project: string, name: string) =>
  kitOf(project).components.find((one) => one.name === name)?.examples ?? [];

/** What a page holds: the example's code, the providers around it, the kit's style files, the kit's components flagged `unmarked`; whether kit.json has the mount open the example, or the server renderer draw it; what is done on the page before it is read. */
export type Page = {
  code: string;
  providers: string[];
  files: string[];
  unmarked: string[];
  opens: boolean;
  server: boolean;
  act: Act | undefined;
};

/** A page that threw past the example's boundary. */
export const THREW: Partial<DrawnExample> = { shown: false, clean: false };

/** The tags of the marks a page shows for `code`: each name it opens that carries a mark, on a `div`. */
const marksOf = (code: string, unmarked: string[]): Record<string, string> =>
  Object.fromEntries(
    [...code.matchAll(/<([A-Z][A-Za-z0-9]*)/g)]
      .map((one) => one[1] ?? '')
      .filter((name) => !unmarked.includes(name))
      .map((name) => [name, 'div']),
  );

/**
 * A browser that draws each asked example of kit.json as it stands on disk: shown, clean, with a
 * font and content, the mark of every name the kit does not write unmarked landed, no class and no
 * unresolved name unless `answer` says otherwise. The package exports `objects`, and its types refuse
 * the codes of `rejects`. It records the keys and the providers of each draw, how many drawing
 * sessions were opened and closed, how often the exports were read, and each time the types were
 * asked, the codes kit.json held.
 */
export function drawing(
  answer: (page: Page) => Partial<DrawnExample> = () => ({}),
  objects: ExportedObject[] = [],
  rejects: string[] = [],
) {
  const typed: string[][] = [];
  const calls: { keys: string[] | undefined; providers: string[] }[] = [];
  const sessions = { opened: 0, closed: 0 };
  const exports = { read: 0 };
  const draw: DrawExamples = (project) => {
    sessions.opened += 1;
    return Promise.resolve({
      async draw(keys, acts) {
        const kit = kitOf(project);
        const providers = kit.runtime.providers.map((one) => one.import.name);
        calls.push({ keys: keys === undefined ? undefined : [...keys], providers });
        const every = kit.components.flatMap((one) =>
          one.examples.map((each, index) => ({ key: `${one.name}.${index + 1}`, example: each })),
        );
        const asked = keys === undefined ? every : every.filter((one) => keys.includes(one.key));
        return asked.map(({ key, example }) => {
          const { code } = example;
          const unmarked = kit.components
            .filter((one) => one.unmarked === true)
            .map((one) => one.name);
          const given = answer({
            code,
            providers,
            files: kit.runtime.styles.files,
            unmarked,
            opens: example.opens === true,
            server: example.server === true,
            act: acts?.get(key),
          });
          // Every marked name the code writes landed on an element, when the page shows.
          const tags = given.tags ?? (given.shown === false ? {} : marksOf(code, unmarked));
          return {
            key,
            shown: true,
            clean: true,
            errors: [],
            tags,
            // Each of them has a box, unless `answer` says otherwise.
            drawn: Object.keys(tags),
            rendered: {},
            hosts: {},
            silent: [],
            blank: [],
            roles: {},
            effects: {},
            expands: false,
            classed: [],
            content: true,
            // No visible text, unless `answer` says otherwise.
            text: '',
            font: true,
            missing: [],
            misses: {},
            provides: {},
            through: {},
            inner: {},
            unresolved: 0,
            lightness: 1,
            deprecations: [],
            root: [],
            paints: [],
            lacking: { classes: [], fonts: [] },
            schemes: [],
            ...given,
          };
        });
      },
      async exported() {
        exports.read += 1;
        return objects;
      },
      async refused() {
        const held = kitOf(project).components.flatMap((one) =>
          one.examples.map(({ code }, index) => ({ key: `${one.name}.${index + 1}`, code })),
        );
        typed.push(held.map((one) => one.code));
        return held.filter((one) => rejects.includes(one.code)).map((one) => one.key);
      },
      async close() {
        sessions.closed += 1;
      },
    });
  };
  return { calls, draw, sessions, exports, typed };
}

export const trial = (
  project: string,
  described: Described,
  draw: DrawExamples,
  around?: RootAround[],
) => {
  const { kits, kitWriter } = compileDeps(project, fakeCompiler());
  const deps = { kits, kitWriter, draw, projectFiles: createProjectFiles };
  return trialKit(deps, project, KIT_ID, described, undefined, around);
};
